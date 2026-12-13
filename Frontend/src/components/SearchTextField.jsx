import { Search } from 'lucide-react';
const SearchTextField = ({ text, className = '', onTextChanged }) => <label className={`apple-search ${className}`}><Search size={20} /><input type="search" aria-label="Buscar" placeholder="Buscar…" value={text} onChange={onTextChanged} /></label>;
export default SearchTextField;
