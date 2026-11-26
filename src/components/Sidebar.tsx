import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useProjects } from '../context/ProjectContext';
import { format } from 'date-fns';
import { normalizeProgressStage } from '../types';
import { Zap, Target, Settings, UserPlus, Briefcase, X, BarChart3, BookOpen, Send } from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user } = useAuth();
  const { projects, actions } = useProjects();

  const todayStr = format(new Date(), 'yyyy-MM-dd');
  // 各アクティブ案件（失注以外）につき最新の未完了アクション（先頭1件）のみを参照して件数ズレを防止
  const todayTodoCount = projects.reduce((count, p) => {
    if (p.status === '失注') return count;
    const latestNext = actions.find(a => a.projectId === p.id && a.status === '未完了');
    if (latestNext?.deadline && latestNext.deadline.slice(0, 10) <= todayStr) {
      return count + 1;
    }
    return count;
  }, 0);

  const kzCount = projects.filter(
    p => p.status !== '失注' && normalizeProgressStage(p) === 'kz送客'
  ).length;

  const sectionTitleStyle: React.CSSProperties = {
    fontSize: '0.67rem',
    fontWeight: 800,
    color: '#64748b',
    letterSpacing: '0.04em',
    padding: '0.35rem 0.7rem 0.18rem',
    userSelect: 'none'
  };

  const dividerStyle: React.CSSProperties = {
    borderTop: '1px solid #1e293b',
    margin: '0.4rem 0.4rem 0.25rem'
  };

  const displayName =
    !user?.name || user.name === 'taka9009' || user.name === '管理者' || user.name.includes('@')
      ? '松浦'
      : user.name;

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="sidebar-overlay"
          onClick={onClose}
          style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.5)', zIndex: 998 }}
        />
      )}

      <div className={`sidebar ${isOpen ? 'open' : ''}`}>
        {/* 上部ブランドヘッダー（固定） */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0, paddingBottom: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
            <img
              src="/app-icon.png"
              alt="Temasak App Icon"
              style={{ width: '34px', height: '34px', borderRadius: '9px', boxShadow: '0 4px 12px rgba(0, 0, 0, 0.25)', objectFit: 'cover', flexShrink: 0 }}
            />
            <div style={{ minWidth: 0 }}>
              <h1 style={{ fontSize: '1.08rem', margin: 0, fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.2 }}>
                テマサック営業OS
              </h1>
              <div style={{ fontSize: '0.66rem', color: '#94a3b8', marginTop: '0.1rem' }}>
                KPI・案件・AIナレッジ統合
              </div>
            </div>
          </div>
          <button
            className="mobile-close-btn"
            onClick={onClose}
            style={{ background: 'transparent', border: 'none', color: '#fff', display: 'none', cursor: 'pointer' }}
          >
            <X size={22} />
          </button>
        </div>

        {/* 中央スクロール可能ナビゲーション（3グループ構成・すべて1行表示） */}
        <nav
          className="sidebar-nav"
          style={{
            flex: 1,
            overflowY: 'auto',
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.18rem'
          }}
        >
          <div style={sectionTitleStyle}>毎日の営業・ToDo</div>

          <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose} end>
            <Zap size={17} color="#fbbf24" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', minWidth: 0 }}>
              <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>超かんたん司令室</span>
              <span
                style={{
                  backgroundColor: 'rgba(148, 163, 184, 0.2)',
                  color: '#e2e8f0',
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  padding: '0.08rem 0.45rem',
                  borderRadius: '999px',
                  flexShrink: 0
                }}
              >
                {projects.length}
              </span>
            </span>
          </NavLink>

          <NavLink to="/classic-dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Target size={17} color="#34d399" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', minWidth: 0 }}>
              <span style={{ fontWeight: 700 }}>今日のToDo</span>
              {todayTodoCount > 0 && (
                <span
                  style={{
                    backgroundColor: '#ef4444',
                    color: '#ffffff',
                    fontSize: '0.68rem',
                    fontWeight: 900,
                    minWidth: '20px',
                    height: '20px',
                    padding: '0 6px',
                    borderRadius: '999px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {todayTodoCount}
                </span>
              )}
            </span>
          </NavLink>

          <NavLink to="/projects" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose} end>
            <Briefcase size={17} color="#93c5fd" style={{ flexShrink: 0 }} />
            <span>カンバン・カレンダー</span>
          </NavLink>

          <NavLink to="/kz-list" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Send size={17} color="#22d3ee" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.4rem', minWidth: 0 }}>
              <span style={{ fontWeight: 700 }}>kz送客リスト</span>
              {kzCount > 0 && (
                <span
                  style={{
                    backgroundColor: 'rgba(6, 182, 212, 0.25)',
                    color: '#67e8f9',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    padding: '0.08rem 0.45rem',
                    borderRadius: '999px',
                    flexShrink: 0
                  }}
                >
                  {kzCount}
                </span>
              )}
            </span>
          </NavLink>

          <div style={dividerStyle} />
          <div style={sectionTitleStyle}>登録・分析</div>

          <NavLink to="/projects/new" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <UserPlus size={17} color="#a5b4fc" style={{ flexShrink: 0 }} />
            <span>新規案件の追加</span>
          </NavLink>

          <NavLink to="/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <BarChart3 size={17} color="#6ee7b7" style={{ flexShrink: 0 }} />
            <span>KPI・ファネル分析</span>
          </NavLink>

          <div style={dividerStyle} />
          <div style={sectionTitleStyle}>ガイド・設定</div>

          <NavLink to="/guide" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <BookOpen size={17} color="#fde68a" style={{ flexShrink: 0 }} />
            <span>操作ガイド・全体図</span>
          </NavLink>

          <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onClose}>
            <Settings size={17} color="#cbd5e1" style={{ flexShrink: 0 }} />
            <span>設定</span>
          </NavLink>
        </nav>

        {/* 最下部固定プロフィールフッター（重なり防止） */}
        <div
          style={{
            flexShrink: 0,
            marginTop: 'auto',
            borderTop: '1px solid #1e293b',
            paddingTop: '0.85rem',
            paddingLeft: '0.35rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.7rem',
            color: '#94a3b8'
          }}
        >
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              backgroundColor: '#334155',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              fontWeight: 800,
              fontSize: '0.85rem',
              flexShrink: 0
            }}
          >
            松
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.25 }}>
              {displayName}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>北海道・東北 担当</div>
          </div>
        </div>
      </div>
    </>
  );
}
