import { useState } from 'react';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import { PageHeading } from '../../../components/ui/AdminShared';
import VentasGenerales from './VentasGenerales/VentasGenerales';
import VentasProducto from './VentasProducto/VentasProducto';
import RendimientoPersonal from './RendimientoPersonal/RendimientoPersonal';
import PedidosEliminados from './PedidosEliminados/PedidosEliminados';

export default function AdminReportes() {
    const [activeTab, setActiveTab] = useState('generales');
    return <section className="apple-page apple-reports"><PageHeading title="Reportes" subtitle="Una mirada clara a tu cafetería." />
        <SegmentedControl value={activeTab} onChange={setActiveTab} label="Tipo de reporte" options={[{ value: 'generales', label: 'Ventas' }, { value: 'productos', label: 'Productos' }, { value: 'personal', label: 'Personal' }, { value: 'eliminados', label: 'Eliminados' }]} />
        <div className="apple-report-panel">{activeTab === 'generales' && <VentasGenerales />}{activeTab === 'productos' && <VentasProducto />}{activeTab === 'personal' && <RendimientoPersonal />}{activeTab === 'eliminados' && <PedidosEliminados />}</div>
    </section>;
}
