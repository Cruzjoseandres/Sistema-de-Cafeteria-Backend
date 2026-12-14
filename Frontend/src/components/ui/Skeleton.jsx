function LoadingSurface({ children, className = '' }) {
    return <div className={`apple-skeleton-layout ${className}`} role="status" aria-label="Cargando" aria-busy="true"><div aria-hidden="true">{children}</div></div>;
}

function Block({ className = '' }) {
    return <div className={`apple-skeleton ${className}`} />;
}

function Lines() {
    return <div className="apple-skeleton-copy"><Block className="sk-title" /><Block className="sk-line" /><Block className="sk-price" /></div>;
}

function Cards({ count = 5, withThumb = false, className = 'apple-admin-grid' }) {
    return <div className={className}>{Array.from({ length: count }, (_, index) => <div className="apple-card apple-skeleton-card" key={index}>{withThumb && <Block className="sk-thumb" />}<Lines /></div>)}</div>;
}

function Chips() {
    return <div className="apple-skeleton-chips">{[0, 1, 2, 3].map(index => <Block className="sk-chip" key={index} />)}</div>;
}

export function ListCardsSkeleton({ count = 5, withThumb = false }) {
    return <LoadingSurface><Cards count={count} withThumb={withThumb} /></LoadingSurface>;
}

export function MenuSkeleton() {
    return <LoadingSurface><Chips /><Cards count={5} withThumb className="apple-product-grid" /></LoadingSurface>;
}

export function ProductDetailSkeleton() {
    return <LoadingSurface><Block className="sk-back-pill" /><div className="apple-card apple-detail"><Block className="sk-hero" /><div className="apple-detail-copy apple-skeleton-copy"><Block className="sk-chip" /><Block className="sk-heading" /><Block className="sk-price" /><Block className="sk-line" /><Block className="sk-line" /><Block className="sk-title" /></div></div></LoadingSurface>;
}

export function PosOrdersSkeleton() {
    return <LoadingSurface><Block className="sk-heading" /><Cards count={3} className="apple-orders-grid" /><Block className="sk-heading sk-section" /><div className="apple-skeleton-tiles">{[0, 1, 2, 3].map(index => <div className="apple-card apple-skeleton-tile" key={index}><Block className="sk-icon" /><Block className="sk-title" /></div>)}</div></LoadingSurface>;
}

export function PedidoViewSkeleton() {
    return <LoadingSurface><div className="apple-skeleton-header"><Block className="sk-back" /><Block className="sk-heading" /></div><Chips /><div className="apple-skeleton-accounts">{[0, 1].map(index => <div className="apple-card apple-skeleton-account" key={index}><Block className="sk-title" />{[0, 1, 2].map(line => <div className="apple-skeleton-item" key={line}><Block className="sk-line" /><Block className="sk-price" /></div>)}</div>)}</div></LoadingSurface>;
}

export function DashboardSkeleton() {
    return <LoadingSurface><Cards count={4} className="apple-skeleton-tiles" /><Block className="sk-heading sk-section" /><div className="apple-skeleton-tiles">{[0, 1, 2, 3].map(index => <div className="apple-card apple-skeleton-action" key={index}><Block className="sk-icon" /><Block className="sk-title" /></div>)}</div><Block className="sk-heading sk-section" /><Cards count={3} className="apple-activity-list" /></LoadingSurface>;
}

export function PageSkeleton() {
    return <div className="apple-ui apple-page"><LoadingSurface><Block className="sk-heading" /><Cards count={3} className="apple-activity-list" /></LoadingSurface></div>;
}
