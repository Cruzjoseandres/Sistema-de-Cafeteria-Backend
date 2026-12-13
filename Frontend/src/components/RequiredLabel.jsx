const RequiredLabel = ({ htmlFor, children }) => <label htmlFor={htmlFor}>{children} <span className="apple-danger-text">*</span></label>;
export default RequiredLabel;
