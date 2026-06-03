import { useQuery } from '@tanstack/react-query';
import api from '../api/axios';
import { Link } from 'react-router-dom';
import { FileText, AlertTriangle, CheckCircle, Clock, ArrowRight, ShieldAlert, Upload } from 'lucide-react';
import { motion } from 'framer-motion';
import { getRiskScore, statusBadge, flagCardClass } from '../utils/risk';
import PageHeader from '../components/PageHeader';
import LoadingSpinner from '../components/LoadingSpinner';

const Dashboard = () => {
  const { data: contracts, isLoading } = useQuery({
    queryKey: ['contracts'],
    queryFn: async () => {
      const { data } = await api.get('/contracts/list');
      return data;
    },
  });

  const { data: riskStats } = useQuery({
    queryKey: ['risk-stats'],
    queryFn: async () => {
      const { data } = await api.get('/contracts/risk-stats');
      return data;
    },
    enabled: !isLoading && (contracts?.some((c) => c.status === 'Analyzed') ?? false),
  });

  if (isLoading) return <LoadingSpinner label="Loading your dashboard..." />;

  const totalContracts = contracts?.length || 0;
  const processedContracts = contracts?.filter((c) => c.status === 'Analyzed').length || 0;
  const totals = riskStats?.riskTotals || { Critical: 0, High: 0, Medium: 0, Low: 0 };

  return (
    <div className="animate-in">
      <PageHeader
        title="Dashboard"
        subtitle="Monitor contract risk across your portfolio at a glance."
        action={
          <Link to="/upload" className="btn-primary">
            <Upload size={18} />
            Upload contract
          </Link>
        }
      />

      <div className="grid-3">
        {[
          { label: 'Total contracts', value: totalContracts, icon: FileText, iconClass: 'icon-primary' },
          { label: 'Analyzed', value: processedContracts, icon: CheckCircle, iconClass: 'icon-secondary' },
          { label: 'In progress', value: totalContracts - processedContracts, icon: Clock, iconClass: 'icon-warning' },
        ].map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="glass-panel stat-card"
          >
            <div className="stat-card__inner">
              <div>
                <p className="stat-card__label">{stat.label}</p>
                <h3 className="stat-card__value">{stat.value}</h3>
              </div>
              <div className={`stat-card__icon ${stat.iconClass}`}>
                <stat.icon size={28} />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {processedContracts > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-10">
          <h2 className="section-title">
            <ShieldAlert className="icon-danger" />
            Red flag overview
          </h2>
          <div className="grid-4">
            {['Critical', 'High', 'Medium', 'Low'].map((label) => (
              <div key={label} className={flagCardClass(label)}>
                <p className="flag-card__label">{label}</p>
                <p className="flag-card__count">{totals[label]}</p>
              </div>
            ))}
          </div>

          {riskStats?.attentionContracts?.length > 0 ? (
            <div className="glass-panel p-6" style={{ marginTop: '1.5rem' }}>
              <h3 className="section-title" style={{ fontSize: '1rem' }}>
                <AlertTriangle className="icon-warning" size={18} />
                Needs your attention
              </h3>
              <ul className="attention-list">
                {riskStats.attentionContracts.map((c) => (
                  <li key={c._id} className="attention-item">
                    <div>
                      <p className="text-white" style={{ fontWeight: 500 }}>{c.title}</p>
                      <p className="text-xs text-muted mt-2">
                        Risk {c.riskScore}/100 · {c.criticalCount} critical · {c.highCount} high ·{' '}
                        {c.missingCount} gaps
                      </p>
                    </div>
                    <Link to={`/contract/${c._id}`} className="btn-ghost shrink-0">
                      Review <ArrowRight size={14} />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-muted text-sm">No high-priority red flags right now.</p>
          )}
        </motion.div>
      )}

      <div className="glass-panel table-panel">
        <div className="table-panel__head">
          <h2>Recent contracts</h2>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Status</th>
                <th>Risk</th>
                <th>Date</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {contracts?.map((contract, index) => (
                <motion.tr
                  key={contract._id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <td style={{ fontWeight: 500, color: '#fff' }}>{contract.title}</td>
                  <td>
                    <span className={statusBadge(contract.status)}>{contract.status}</span>
                  </td>
                  <td>
                    {contract.status === 'Analyzed' ? (
                      <span className="risk-score-cell">
                        {getRiskScore(contract)}
                        <span>/100</span>
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="text-muted">{new Date(contract.createdAt).toLocaleDateString()}</td>
                  <td>
                    <Link to={`/contract/${contract._id}`} className="btn-ghost">
                      View <ArrowRight size={14} />
                    </Link>
                  </td>
                </motion.tr>
              ))}
              {contracts?.length === 0 && (
                <tr>
                  <td colSpan="5" className="table-empty">
                    <FileText size={48} />
                    <p className="text-muted mb-6">No contracts yet</p>
                    <Link to="/upload" className="btn-primary inline-flex">
                      Upload your first contract
                    </Link>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
