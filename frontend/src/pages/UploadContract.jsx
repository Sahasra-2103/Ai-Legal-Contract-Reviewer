import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { Upload, File, Loader, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import PageHeader from '../components/PageHeader';

const UploadContract = () => {
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const navigate = useNavigate();

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      if (!title) setTitle(e.target.files[0].name.replace('.pdf', ''));
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);

    try {
      const { data } = await api.post('/contracts/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      api.post(`/contracts/analyze/${data._id}`).catch(console.error);
      navigate('/dashboard');
    } catch (error) {
      alert(error.response?.data?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="upload-page animate-in">
      <PageHeader
        title="Upload contract"
        subtitle="Drop a PDF and we'll extract clauses, flag risks, and build your report."
      />

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-panel form-card">
        <form onSubmit={handleUpload}>
          <div className="form-group">
            <label className="form-label">Contract title</label>
            <input
              type="text"
              className="input-field"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vendor Agreement 2024"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">PDF document</label>
            <div
              className={`dropzone ${file || dragOver ? 'dropzone--active' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const f = e.dataTransfer.files[0];
                if (f?.type === 'application/pdf') {
                  setFile(f);
                  if (!title) setTitle(f.name.replace('.pdf', ''));
                }
              }}
            >
              <input type="file" accept=".pdf" onChange={handleFileChange} required />
              <div className="dropzone__content">
                {file ? (
                  <>
                    <div className="dropzone__icon dropzone__icon--success">
                      <File size={40} />
                    </div>
                    <span className="text-white" style={{ fontSize: '1.125rem', fontWeight: 500 }}>
                      {file.name}
                    </span>
                    <span className="text-sm text-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</span>
                  </>
                ) : (
                  <>
                    <div className="dropzone__icon dropzone__icon--primary">
                      <Upload size={40} />
                    </div>
                    <span className="text-white" style={{ fontSize: '1.125rem' }}>
                      Drag & drop your contract
                    </span>
                    <span className="text-sm text-muted">or click to browse · PDF up to 10MB</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="info-banner">
            <Sparkles size={18} />
            <p>Analysis runs automatically after upload — clause extraction, risk scoring, and compliance check.</p>
          </div>

          <button type="submit" className="btn-primary btn-primary--block" style={{ padding: '1rem', fontSize: '1.125rem' }} disabled={!file || isUploading}>
            {isUploading ? (
              <>
                <Loader size={22} className="icon-spin" />
                Uploading & analyzing...
              </>
            ) : (
              'Upload & analyze'
            )}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

export default UploadContract;
