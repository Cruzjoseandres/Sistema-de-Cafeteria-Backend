import { Cuenta } from '../../cuenta/entities/cuenta.entity';
import { Producto } from '../../producto/entities/producto.entity';
import { Estado } from '../../estado/entities/estado.entity';
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index } from 'typeorm';

@Entity()
@Index(['cuenta'])
@Index(['producto'])
@Index(['estado'])
export class DetallePedido {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    cantidad: number;

    @Column({ default: 0 })
    cantidad_entregada: number;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    subtotal: number;

    @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
    precio_unitario: number | null;

    @Column({ nullable: true })
    comentario: string;

    @ManyToOne(() => Cuenta)
    @JoinColumn({ name: 'id_cuenta' })
    cuenta: Cuenta;

    @ManyToOne(() => Producto)
    @JoinColumn({ name: 'id_producto' })
    producto: Producto;

    @ManyToOne(() => Estado)
    @JoinColumn({ name: 'id_estado' })
    estado: Estado;

    @CreateDateColumn()
    created_at: Date;

    @UpdateDateColumn()
    updated_at: Date;

    @DeleteDateColumn()
    deleted_at: Date;

    @Column({ default: false })
    D_E_L_E_T_E_D: boolean;
}
