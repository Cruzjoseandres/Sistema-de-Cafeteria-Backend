import { House, LayoutGrid, ReceiptText, UtensilsCrossed, Plus, ChartNoAxesCombined, Ellipsis } from 'lucide-react';
export const staffLinks = role => role === 'ADMINISTRADOR'
    ? [{ to: '/admin', label: 'Inicio', icon: House }, { to: '/admin/mesas', label: 'Mesas', icon: LayoutGrid }, { to: '/admin/productos', label: 'Productos', icon: UtensilsCrossed }, { to: '/admin/reportes', label: 'Reportes', icon: ChartNoAxesCombined }, { to: '/admin/usuarios', label: 'Más', icon: Ellipsis }]
    : [{ to: '/mesero/mesas', label: 'Mesas', icon: LayoutGrid }, { to: '/mesero/mis-pedidos', label: 'Mis Pedidos', icon: ReceiptText }, { to: '/menu', label: 'Menú', icon: UtensilsCrossed }, { to: '/mesero/mesas?nuevo=1', label: '+ Nuevo', icon: Plus, primary: true }];
