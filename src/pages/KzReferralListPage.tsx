import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, KanbanSquare } from 'lucide-react';
import KzReferralList from '../components/KzReferralList';
import ProjectDetailsPanel from '../components/ProjectDetailsPanel';
import { useProjects } from '../context/ProjectContext';
import type { ProjectDetailTab } from '../components/ProjectDetailsPanel';

export default function KzReferralListPage() {
  const navigate = useNavigate();
  const { projects, actions, handleCompleteAction, postponeAction, updateProject } = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [initialTab, setInitialTab] = useState<ProjectDetailTab>('prepStatus');

  const selectedProject = projects.find(p => p.id === selectedProjectId) || null;

  return (
    <div style={{ maxWidth: '1320px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.1rem', paddingBottom: '4rem' }}>
      {/* ヘッダーバナー */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #0e7490 65%, #0f766e 100%)',
          borderRadius: '1rem',
          padding: '1.2rem 1.5rem',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.85rem',
          boxShadow: '0 10px 24px -5px rgba(14, 116, 144, 0.28)'
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.38rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
            💰 kz送客リスト（補助金コンサルタント KIZASHI 連携管理）
          </h1>
          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.82rem', color: '#cffafe', fontWeight: 600 }}>
            送客日・公的書類4点（GbizID）・申請STEP 1〜3・交付決定（採択➔受注）・KIZASHI報酬支払を一元管理します
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/projects')}
            style={{
              padding: '0.5rem 0.9rem',
              borderRadius: '0.55rem',
              border: '1px solid rgba(255,255,255,0.35)',
              backgroundColor: 'rgba(255,255,255,0.14)',
              color: '#ffffff',
              fontSize: '0.8rem',
              fontWeight: 800,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <KanbanSquare size={15} /> カンバンを開く
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{
              padding: '0.5rem 0.95rem',
              borderRadius: '0.55rem',
              border: 'none',
              backgroundColor: '#f59e0b',
              color: '#0f172a',
              fontSize: '0.8rem',
              fontWeight: 900,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}
          >
            <Zap size={15} /> 超かんたん司令室
          </button>
        </div>
      </div>

      {/* kz送客リスト本体 */}
      <KzReferralList
        onOpenProject={(p, tab = 'prepStatus') => {
          setInitialTab(tab);
          setSelectedProjectId(p.id);
        }}
      />

      {/* 詳細ドロワー */}
      <ProjectDetailsPanel
        project={selectedProject}
        actions={actions}
        onClose={() => setSelectedProjectId(null)}
        onCompleteAction={handleCompleteAction}
        onPostponeAction={postponeAction}
        onUpdateProject={updateProject}
        initialTab={initialTab}
      />
    </div>
  );
}
