import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, ObjectLiteral, Repository, SelectQueryBuilder } from 'typeorm';
import { Cuenta } from '../cuenta/entities/cuenta.entity';
import { DetallePedido } from '../detalle-pedido/entities/detalle-pedido.entity';
import { Pedido } from '../pedido/entities/pedido.entity';

const REPORT_TIME_ZONE = 'America/La_Paz';
// Legacy TypeORM timestamps store UTC without a timezone.
const PAID_AT = "COALESCE(cuenta.fecha_pago, cuenta.updated_at AT TIME ZONE 'UTC')";
const PAID_DAY = `TO_CHAR(${PAID_AT} AT TIME ZONE '${REPORT_TIME_ZONE}', 'YYYY-MM-DD')`;

@Injectable()
export class ReporteService {
    constructor(
        @InjectRepository(Cuenta)
        private readonly cuentaRepository: Repository<Cuenta>,
        @InjectRepository(DetallePedido)
        private readonly detallePedidoRepository: Repository<DetallePedido>,
        @InjectRepository(Pedido)
        private readonly pedidoRepository: Repository<Pedido>,
    ) { }

    private localMidnightUtc(date: string) {
        const midnight = new Date(`${date}T00:00:00.000-04:00`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
            Number.isNaN(midnight.getTime()) ||
            midnight.toISOString().slice(0, 10) !== date) {
            throw new BadRequestException('La fecha debe ser válida y tener formato YYYY-MM-DD');
        }
        return midnight;
    }

    private applyDateRange<Entity extends ObjectLiteral>(
        query: SelectQueryBuilder<Entity>,
        expression: string,
        startDate?: string,
        endDate?: string,
    ) {
        if (startDate) {
            query.andWhere(`${expression} >= :startUtc`, {
                startUtc: this.localMidnightUtc(startDate).toISOString(),
            });
        }
        if (endDate) {
            const endExclusiveUtc = this.localMidnightUtc(endDate);
            endExclusiveUtc.setUTCDate(endExclusiveUtc.getUTCDate() + 1);
            query.andWhere(`${expression} < :endExclusiveUtc`, {
                endExclusiveUtc: endExclusiveUtc.toISOString(),
            });
        }
        return query;
    }

    private paidAccounts() {
        return this.cuentaRepository.createQueryBuilder('cuenta')
            .innerJoin('cuenta.pedido', 'pedido')
            .where('cuenta.D_E_L_E_T_E_D = false')
            .andWhere('pedido.D_E_L_E_T_E_D = false')
            .andWhere('cuenta.id_estado = 3');
    }

    private paidDetails() {
        return this.detallePedidoRepository.createQueryBuilder('dp')
            .innerJoin('dp.producto', 'producto')
            .innerJoin('dp.cuenta', 'cuenta')
            .innerJoin('cuenta.pedido', 'pedido')
            .where('dp.D_E_L_E_T_E_D = false')
            .andWhere('cuenta.D_E_L_E_T_E_D = false')
            .andWhere('pedido.D_E_L_E_T_E_D = false')
            .andWhere('cuenta.id_estado = 3');
    }

    async getVentasGenerales(startDate?: string, endDate?: string) {
        const query = this.paidAccounts()
            .select(PAID_DAY, 'fecha')
            .addSelect('SUM(cuenta.total)', 'total_ventas')
            .addSelect(
                `SUM(CASE
                    WHEN cuenta.tipo_pago = 'Efectivo' THEN cuenta.total
                    WHEN cuenta.tipo_pago = 'Mixto' THEN COALESCE(cuenta.monto_efectivo, 0)
                    ELSE 0 END)`,
                'total_efectivo'
            )
            .addSelect(
                `SUM(CASE
                    WHEN cuenta.tipo_pago = 'QR' THEN cuenta.total
                    WHEN cuenta.tipo_pago = 'Mixto' THEN COALESCE(cuenta.monto_qr, 0)
                    ELSE 0 END)`,
                'total_qr'
            );

        const result = await this.applyDateRange(query, PAID_AT, startDate, endDate)
            .groupBy(PAID_DAY)
            .orderBy('fecha', 'ASC')
            .getRawMany();

        return result.map((item) => ({
            fecha: item.fecha,
            total_ventas: parseFloat(item.total_ventas) || 0,
            total_efectivo: parseFloat(item.total_efectivo) || 0,
            total_qr: parseFloat(item.total_qr) || 0,
        }));
    }

    async getVentasProducto(startDate?: string, endDate?: string) {
        const query = this.paidDetails()
            .select('producto.nombre', 'producto')
            .addSelect('SUM(dp.cantidad)', 'cantidad_vendida')
            .addSelect('SUM(dp.subtotal)', 'ingreso_generado');

        const result = await this.applyDateRange(query, PAID_AT, startDate, endDate)
            .groupBy('producto.id')
            .addGroupBy('producto.nombre')
            .orderBy('cantidad_vendida', 'DESC')
            .getRawMany();

        return result.map((item) => ({
            producto: item.producto,
            cantidad_vendida: parseInt(item.cantidad_vendida, 10),
            ingreso_generado: parseFloat(item.ingreso_generado) || 0,
        }));
    }

    async getRendimientoPersonal(startDate?: string, endDate?: string) {
        const query = this.pedidoRepository
            .createQueryBuilder('pedido')
            .innerJoin('pedido.usuario', 'usuario')
            .innerJoin('usuario.persona', 'persona')
            // Join with 'cuenta' to calculate total sales generated by the waiter
            .innerJoin('pedido.cuentas', 'cuenta', 'cuenta.D_E_L_E_T_E_D = false AND cuenta.id_estado = 3')
            .select("CONCAT(persona.nombre, ' ', persona.apellido)", 'mesero')
            .addSelect('usuario.id', 'usuario_id')
            .addSelect('COUNT(DISTINCT pedido.id)', 'pedidos_atendidos')
            .addSelect('COALESCE(SUM(cuenta.total), 0)', 'total_recaudado')
            .where('pedido.D_E_L_E_T_E_D = false');

        const result = await this.applyDateRange(query, PAID_AT, startDate, endDate)
            .groupBy('usuario.id')
            .addGroupBy('persona.nombre')
            .addGroupBy('persona.apellido')
            .orderBy('pedidos_atendidos', 'DESC')
            .getRawMany();

        return result.map((item) => ({
            usuario_id: item.usuario_id,
            mesero: item.mesero,
            pedidos_atendidos: parseInt(item.pedidos_atendidos, 10),
            total_recaudado: parseFloat(item.total_recaudado)
        }));
    }

    async getPedidosMeseroRendimiento(usuarioId: number, startDate?: string, endDate?: string) {
        // Query to fetch the exact orders that contributed to the waiter's performance metrics
        const query = this.pedidoRepository
            .createQueryBuilder('pedido')
            .leftJoinAndSelect('pedido.mesa', 'mesa')
            .leftJoinAndSelect('pedido.estado', 'estado')
            .innerJoin('pedido.cuentas', 'cuenta', 'cuenta.D_E_L_E_T_E_D = false AND cuenta.id_estado = 3')
            .addSelect('SUM(cuenta.total)', 'total_pedido')
            .where('pedido.D_E_L_E_T_E_D = false')
            .andWhere('pedido.id_usuario = :usuarioId', { usuarioId });

        const rawResults = await this.applyDateRange(query, PAID_AT, startDate, endDate)
            .groupBy('pedido.id')
            .addGroupBy('mesa.id')
            .addGroupBy('estado.id')
            .addGroupBy('pedido.created_at')
            .orderBy('pedido.created_at', 'DESC')
            .getRawAndEntities();

        return rawResults.entities.map((pedido, index) => {
            const raw = rawResults.raw[index];
            return {
                id: pedido.id,
                fecha: pedido.created_at,
                mesa_numero: pedido.mesa?.numero || 'S/M',
                estado_nombre: pedido.estado?.nombre || 'Desconocido',
                total_recaudado: parseFloat(raw.total_pedido) || 0
            };
        });
    }

    async getDashboardKpis(startDate?: string, endDate?: string) {
        if (!startDate && !endDate) {
            const dateParts = new Intl.DateTimeFormat('en', {
                timeZone: REPORT_TIME_ZONE,
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
            }).formatToParts(new Date());
            const today = ['year', 'month', 'day']
                .map(part => dateParts.find(datePart => datePart.type === part)?.value)
                .join('-');
            startDate = today;
            endDate = today;
        }

        const sales = this.applyDateRange(this.paidAccounts(), PAID_AT, startDate, endDate)
            .select('SUM(cuenta.total)', 'total_ventas')
            .addSelect('COUNT(DISTINCT pedido.id)', 'total_pedidos')
            .addSelect(
                `SUM(CASE cuenta.tipo_pago
                    WHEN 'Efectivo' THEN cuenta.total
                    WHEN 'Mixto' THEN cuenta.monto_efectivo ELSE 0 END)`,
                'total_efectivo',
            )
            .addSelect(
                `SUM(CASE cuenta.tipo_pago
                    WHEN 'QR' THEN cuenta.total
                    WHEN 'Mixto' THEN cuenta.monto_qr ELSE 0 END)`,
                'total_qr',
            );

        const popularItem = this.applyDateRange(this.paidDetails(), PAID_AT, startDate, endDate)
            .select('producto.nombre', 'nombre')
            .addSelect('SUM(dp.cantidad)', 'cantidad')
            .groupBy('producto.id')
            .addGroupBy('producto.nombre')
            .orderBy('cantidad', 'DESC')
            .limit(1);

        const [totals, item, activity] = await Promise.all([
            sales.getRawOne(),
            popularItem.getRawOne(),
            this.loadRecentActivity({ paid: 5, pending: 3, deleted: 3 }),
        ]);

        return {
            total_sales_today: Number(totals?.total_ventas ?? 0),
            ventas_efectivo: Number(totals?.total_efectivo ?? 0),
            ventas_qr: Number(totals?.total_qr ?? 0),
            orders_processed_today: Number(totals?.total_pedidos ?? 0),
            sales_growth_percentage: 0,
            orders_growth_percentage: 0,
            popular_item: item ? { name: item.nombre, orders: Number(item.cantidad) } : null,
            recent_orders: activity.slice(0, 8).map(({ date, ...entry }) => entry),
        };
    }

    async getPedidosEliminados(startDate?: string, endDate?: string) {
        const query = this.pedidoRepository
            .createQueryBuilder('pedido')
            .leftJoinAndSelect('pedido.usuario', 'usuario')
            .leftJoinAndSelect('usuario.persona', 'persona')
            .where('pedido.D_E_L_E_T_E_D = true');

        const deletedOrders = await this.applyDateRange(
            query, "pedido.updated_at AT TIME ZONE 'UTC'", startDate, endDate,
        )
            .orderBy('pedido.updated_at', 'DESC')
            .getMany();

        return deletedOrders.map(pedido => ({
            id: pedido.id,
            fecha: pedido.updated_at || pedido.created_at,
            responsable: pedido.usuario?.persona ? `${pedido.usuario.persona.nombre} ${pedido.usuario.persona.apellido}` : 'Usuario Desconocido',
            justificativo: pedido.justificativo_eliminacion || 'Sin justificativo registrado'
        }));
    }

    async getActividadReciente() {
        const activity = await this.loadRecentActivity({ paid: 20, pending: 20, deleted: 15 });
        return activity.sort((a, b) => b.date.getTime() - a.date.getTime()).slice(0, 50);
    }

    private async loadRecentActivity(limits: { paid: number; pending: number; deleted: number }) {
        const [paidAccounts, pendingOrders, deletedOrders] = await Promise.all([
            this.paidAccounts()
                .orderBy(PAID_AT, 'DESC')
                .limit(limits.paid)
                .getMany(),
            this.pedidoRepository.createQueryBuilder('pedido')
                .innerJoinAndSelect('pedido.estado', 'estado')
                .where('pedido.D_E_L_E_T_E_D = false')
                .andWhere('estado.nombre IN (:...estados)', { estados: ['PENDIENTE', 'EN_PREPARACION', 'LISTO'] })
                .orderBy('pedido.created_at', 'DESC')
                .limit(limits.pending)
                .getMany(),
            this.pedidoRepository.createQueryBuilder('pedido')
                .where('pedido.D_E_L_E_T_E_D = true')
                .orderBy('pedido.updated_at', 'DESC')
                .limit(limits.deleted)
                .getMany(),
        ]);

        const orders = [...pendingOrders, ...deletedOrders];
        const accounts = await this.cuentaRepository.find({
            where: { pedido: { id: In(orders.map(order => order.id)) }, D_E_L_E_T_E_D: false },
            relations: { pedido: true },
        });

        const accountsByOrder = new Map<number, Cuenta[]>();
        for (const account of accounts) {
            const orderId = account.pedido.id;
            const group = accountsByOrder.get(orderId) ?? [];
            group.push(account);
            accountsByOrder.set(orderId, group);
        }

        const accountIds = [...new Set([...paidAccounts, ...accounts].map(account => account.id))];
        const details = await this.detallePedidoRepository.find({
            where: { cuenta: { id: In(accountIds) }, D_E_L_E_T_E_D: false },
            relations: { cuenta: true, producto: true },
        });

        const itemsByAccount = new Map<number, string[]>();
        for (const detail of details) {
            const accountId = detail.cuenta.id;
            const items = itemsByAccount.get(accountId) ?? [];
            items.push(`${detail.cantidad}x ${detail.producto?.nombre || 'Producto'}`);
            itemsByAccount.set(accountId, items);
        }

        const orderSummary = (order: Pedido) => {
            const orderAccounts = accountsByOrder.get(order.id) ?? [];
            return {
                id: `#P${String(order.id).padStart(4, '0')}`,
                items: orderAccounts.flatMap(account => itemsByAccount.get(account.id) ?? []).join(', ') || 'Sin items',
                amount: orderAccounts.reduce((total, account) => total + Math.round(Number(account.total) * 100), 0) / 100,
            };
        };

        return [
            ...deletedOrders.map(order => {
                const summary = orderSummary(order);
                return {
                    ...summary,
                    items: `[ELIMINADO] ${summary.items}`,
                    status: 'ELIMINADO',
                    justificativo: order.justificativo_eliminacion,
                    date: order.updated_at,
                };
            }),
            ...pendingOrders.map(order => ({
                ...orderSummary(order),
                status: order.estado?.nombre || 'Abierto',
                date: order.created_at,
            })),
            ...paidAccounts.map(account => ({
                id: `#C${String(account.id).padStart(4, '0')}`,
                items: itemsByAccount.get(account.id)?.join(', ') || 'Sin items detallados',
                amount: Number(account.total),
                status: 'Completado',
                date: account.fecha_pago ?? account.updated_at,
            })),
        ];
    }
}
