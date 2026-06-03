const LoadingSpinner = ({ label = 'Loading...' }) => (
  <div className="loading-screen">
    <div className="spinner" />
    <p className="text-muted">{label}</p>
  </div>
);

export default LoadingSpinner;
