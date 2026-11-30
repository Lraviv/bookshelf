import { useState } from 'react';
import { BookOpen, Clock, Bookmark, BarChart2, Plus, Trash2, Heart, List as ListIcon, X, Settings, ChevronLeft, ChevronRight, Users, CircleDashed, PenLine } from 'lucide-react';
import { Link, useRouter, useRouterState } from '@tanstack/react-router';
import { useLists, useCreateList, useDeleteList } from '../api/hooks';
import { useEscape } from '../useEscape';
import styles from './Sidebar.module.css';

interface Props {
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({ isOpenMobile, onCloseMobile }: Props) {
  useEscape(() => onCloseMobile?.(), !!isOpenMobile);
  const { data: lists } = useLists();
  const createList = useCreateList();
  const deleteList = useDeleteList();
  const [newListName, setNewListName] = useState('');
  const [showNewList, setShowNewList] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const router = useRouter();
  const pathname = useRouterState({ select: st => st.location.pathname });

  // Soft pastel colors for lists
  const LIST_COLORS = ['#d1bfe3', '#b4d3b2', '#b3cde3', '#f4b3b3', '#fce4b4', '#e2d5f0'];
  const [colorIdx, setColorIdx] = useState(0);

  const handleCreateList = async () => {
    if (!newListName.trim()) return;
    await createList.mutateAsync({ name: newListName.trim(), color: LIST_COLORS[colorIdx] });
    setNewListName('');
    setShowNewList(false);
  };

  const navItem = (to: string, icon: React.ReactNode, label: string) => (
    <Link
      to={to}
      className={styles.navItem}
      activeProps={{ className: styles.active }}
      onClick={onCloseMobile}
      title={isCollapsed ? label : undefined}
    >
      {icon} <span>{label}</span>
    </Link>
  );

  return (
    <>
      {/* Mobile overlay */}
      {isOpenMobile && (
        <div className={styles.overlay} onClick={onCloseMobile} />
      )}
      
      <aside className={`${styles.sidebar} ${isOpenMobile ? styles.openMobile : ''} ${isCollapsed && !isOpenMobile ? styles.collapsed : ''}`}>
        <div className={styles.logo} style={{ width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={20} color="var(--accent)" style={{ flexShrink: 0 }} />
            <span>Bookshelf</span>
          </div>
          {!isOpenMobile ? (
            <button className="btn-ghost" onClick={() => setIsCollapsed(!isCollapsed)} style={{ padding: '0.2rem', border: 'none' }} aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              {isCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
            </button>
          ) : (
            <button className="btn-ghost" onClick={onCloseMobile} style={{ padding: '0.2rem' }} aria-label="Close menu">
              <X size={20} />
            </button>
          )}
        </div>

        <nav className={styles.nav} style={{ width: '100%' }}>
          <span className={styles.navLabel}>Library</span>
          {navItem('/', <BarChart2 size={16} />, 'Stats')}
          {navItem('/books/all', <ListIcon size={16} />, 'All books')}
          {navItem('/books/reading', <Clock size={16} />, 'Reading')}
          {navItem('/books/want', <Bookmark size={16} />, 'Want to read')}
          {navItem('/books/incomplete', <CircleDashed size={16} />, 'Incomplete')}
          {navItem('/books/favourites', <Heart size={16} />, 'Favourites')}
          {navItem('/characters', <Users size={16} />, 'Characters')}
          {navItem('/authors', <PenLine size={16} />, 'Authors')}
        </nav>

        <div className={styles.listsSection} style={{ width: '100%' }}>
          <div className={styles.listsHeader}>
            <span className={styles.navLabel}>My Lists</span>
            <button className={styles.addBtn} onClick={() => { if(!isCollapsed) setShowNewList(v => !v); }} title="New list">
              <Plus size={14} />
            </button>
          </div>

          {showNewList && (
            <div className={styles.newListForm}>
              <input
                value={newListName}
                onChange={e => setNewListName(e.target.value)}
                placeholder="List name…"
                onKeyDown={e => e.key === 'Enter' && handleCreateList()}
                autoFocus
              />
              <div className={styles.colorPicker}>
                {LIST_COLORS.map((c, i) => (
                  <button
                    key={c}
                    className={`${styles.colorDot} ${i === colorIdx ? styles.colorActive : ''}`}
                    style={{ background: c }}
                    onClick={() => setColorIdx(i)}
                    type="button"
                  />
                ))}
              </div>
              <div style={{ display: 'flex', gap: '.4rem' }}>
                <button className="btn-primary" style={{ flex: 1, padding: '.4rem' }} onClick={handleCreateList}>
                  Create
                </button>
                <button className="btn-ghost" style={{ padding: '.4rem .6rem' }} onClick={() => setShowNewList(false)}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className={styles.listItems}>
            {lists?.map(list => (
              <div key={list.id} className={styles.listItem}>
                <Link
                  to="/lists/$listId"
                  params={{ listId: list.id.toString() }}
                  className={styles.listName}
                  activeProps={{ className: styles.active }}
                  onClick={onCloseMobile}
                >
                  <span className={styles.listDot} style={{ background: list.color }} />
                  <span>{list.name}</span>
                  <span className={styles.listCount}>{list.book_count}</span>
                </Link>
                <button
                  className={styles.deleteListBtn}
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (confirm(`Delete list "${list.name}"?`)) {
                      deleteList.mutate(list.id);
                      if (pathname === `/lists/${list.id}`) {
                        router.navigate({ to: '/' });
                      }
                    }
                  }}
                  title="Delete list"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.userDetails} style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)', width: '100%' }}>
          <Link
            to="/settings"
            className="btn-ghost"
            activeProps={{ className: styles.active }}
            onClick={onCloseMobile}
            title={isCollapsed ? "Settings & backup" : undefined}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-2)', padding: '0.5rem', textDecoration: 'none', marginBottom: '0.2rem', justifyContent: isCollapsed ? 'center' : 'flex-start' }}
          >
            <Settings size={16} style={{ flexShrink: 0 }} /> {!isCollapsed && <span>Settings & backup</span>}
          </Link>
        </div>
      </aside>
    </>
  );
}

