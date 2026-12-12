import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle,
  Inbox,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  adminLogin,
  adminLogout,
  createRoomPatch,
  deleteAdminInquiry,
  deleteRoomPatch,
  fetchAdminInquiries,
  updateAdminInquiry,
} from '../api/inquiries';
import { CampusPlace, InquiryRecord, InquiryStatus, RoomPatchRecord } from '../types/campus';

interface AdminInboxModalProps {
  places: CampusPlace[];
  isAdmin: boolean;
  adminName: string | null;
  onAuthChange: (authenticated: boolean, username: string | null, openCount: number) => void;
  onPatchesChanged: () => void;
  onClose: () => void;
}

const STATUS_META: Record<InquiryStatus, { label: string; cls: string }> = {
  open: { label: '미확인', cls: 'red' },
  in_progress: { label: '처리중', cls: 'amber' },
  resolved: { label: '반영완료', cls: 'green' },
  dismissed: { label: '보류', cls: 'gray' },
};

export const AdminInboxModal: React.FC<AdminInboxModalProps> = ({
  places,
  isAdmin,
  adminName,
  onAuthChange,
  onPatchesChanged,
  onClose,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<'inquiries' | 'patches'>('inquiries');
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [patches, setPatches] = useState<RoomPatchRecord[]>([]);
  const [loading, setLoading] = useState(false);

  // Quick live room patch form
  const [patchBuildingId, setPatchBuildingId] = useState<number>(1);
  const [patchFloor, setPatchFloor] = useState('1f');
  const [patchNum, setPatchNum] = useState('');
  const [patchName, setPatchName] = useState('');

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchAdminInquiries();
      setInquiries(data.inquiries);
      setPatches(data.roomPatches);
      onAuthChange(true, adminName, data.openCount);
    } catch {
      onAuthChange(false, null, 0);
    } finally {
      setLoading(false);
    }
  }, [adminName, onAuthChange]);

  useEffect(() => {
    if (isAdmin) loadInbox();
  }, [isAdmin, loadInbox]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    try {
      const res = await adminLogin(username.trim(), password);
      onAuthChange(true, res.username, res.openCount);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : '로그인 실패');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await adminLogout();
    onAuthChange(false, null, 0);
  };

  const handleStatusChange = async (id: string, status: InquiryStatus) => {
    await updateAdminInquiry(id, { status });
    await loadInbox();
  };

  const handleAddPatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patchNum.trim() && !patchName.trim()) return;
    await createRoomPatch({
      buildingId: patchBuildingId,
      floorKey: patchFloor,
      num: patchNum.trim(),
      name: patchName.trim(),
    });
    setPatchNum('');
    setPatchName('');
    await loadInbox();
    onPatchesChanged();
  };

  const buildingOptions = places.filter((p) => typeof p.buildingId === 'number');
  const filteredInquiries =
    statusFilter === 'all' ? inquiries : inquiries.filter((i) => i.status === statusFilter);

  return (
    <div className="hv-modal-backdrop" onClick={onClose}>
      <div className="hv-modal-card hv-admin-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hv-modal-head">
          <div className="hv-modal-title">
            <Shield size={18} style={{ color: '#1d4ed8' }} />
            <span>HallymView 관리자 수신함 {adminName ? `(${adminName})` : ''}</span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {isAdmin && (
              <>
                <button type="button" className="hv-icon-btn" onClick={loadInbox} title="새로고침">
                  <RefreshCw size={15} />
                </button>
                <button type="button" className="hv-icon-btn" onClick={handleLogout} title="로그아웃">
                  <LogOut size={15} />
                </button>
              </>
            )}
            <button type="button" className="hv-icon-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {!isAdmin ? (
          <form className="hv-key-form" onSubmit={handleLogin}>
            <div className="hv-engine-banner warn">
              <Lock size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
              관리자 계정으로 로그인하면 사용자 오류 제보 확인 및 v2 강의실 실시간 패치를 관리할 수 있습니다.
            </div>
            <label>관리자 아이디</label>
            <input
              type="text"
              autoFocus
              placeholder="관리자 아이디"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <label>비밀번호</label>
            <input
              type="password"
              placeholder="비밀번호"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            {loginError && <div className="hv-error-box">{loginError}</div>}
            <button type="submit" className="hv-btn-naver" disabled={loggingIn} style={{ width: '100%' }}>
              {loggingIn ? '로그인 중...' : '관리자 로그인'}
            </button>
          </form>
        ) : (
          <>
            <div className="hv-admin-tabs">
              <button
                type="button"
                className={tab === 'inquiries' ? 'active' : ''}
                onClick={() => setTab('inquiries')}
              >
                <Inbox size={14} /> 사용자 문의 ({inquiries.length})
              </button>
              <button
                type="button"
                className={tab === 'patches' ? 'active' : ''}
                onClick={() => setTab('patches')}
              >
                <Wrench size={14} /> v2 실시간 강의실 패치 ({patches.length})
              </button>
            </div>

            {tab === 'inquiries' ? (
              <>
                <div className="hv-status-filter-row">
                  {(['all', 'open', 'in_progress', 'resolved'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      className={statusFilter === st ? 'active' : ''}
                      onClick={() => setStatusFilter(st)}
                    >
                      {st === 'all' ? '전체' : STATUS_META[st].label}
                    </button>
                  ))}
                </div>

                <div className="hv-admin-list">
                  {loading && inquiries.length === 0 ? (
                    <div className="hv-drop-empty">불러오는 중...</div>
                  ) : filteredInquiries.length === 0 ? (
                    <div className="hv-drop-empty">접수된 문의가 없습니다.</div>
                  ) : (
                    filteredInquiries.map((inq) => (
                      <div key={inq.id} className="hv-inq-card">
                        <div className="hv-inq-top">
                          <div className="hv-inq-badges">
                            <span className={`hv-st-pill ${STATUS_META[inq.status].cls}`}>
                              {STATUS_META[inq.status].label}
                            </span>
                            <strong>{inq.buildingName}</strong>
                            {inq.classroomNum && <span className="hv-tag blue">{inq.classroomNum}</span>}
                            <span className="hv-tag">{inq.mapVersion}</span>
                            <span className="hv-tag">{inq.category}</span>
                          </div>
                          <span className="hv-inq-date">
                            {new Date(inq.createdAt).toLocaleString('ko-KR', {
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="hv-inq-msg">{inq.message}</p>
                        <div className="hv-inq-bottom">
                          <span className="hv-inq-contact">
                            {inq.contact ? `연락처: ${inq.contact}` : '익명 제보'}
                          </span>
                          <div className="hv-inq-actions">
                            <select
                              className="hv-select sm"
                              value={inq.status}
                              onChange={(e) => handleStatusChange(inq.id, e.target.value as InquiryStatus)}
                            >
                              <option value="open">미확인</option>
                              <option value="in_progress">처리중</option>
                              <option value="resolved">반영완료</option>
                              <option value="dismissed">보류</option>
                            </select>
                            <button
                              type="button"
                              className="hv-icon-btn"
                              title="삭제"
                              onClick={async () => {
                                await deleteAdminInquiry(inq.id);
                                await loadInbox();
                              }}
                            >
                              <Trash2 size={14} color="#ef4444" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              <>
                <form className="hv-patch-form" onSubmit={handleAddPatch}>
                  <select
                    className="hv-select"
                    value={patchBuildingId}
                    onChange={(e) => setPatchBuildingId(Number(e.target.value))}
                  >
                    {buildingOptions.map((b) => (
                      <option key={b.id} value={b.buildingId}>
                        [{b.buildingNo}관] {b.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className="hv-select"
                    value={patchFloor}
                    onChange={(e) => setPatchFloor(e.target.value)}
                  >
                    {['b2', 'b1', '1f', '2f', '3f', '4f', '5f', '6f'].map((f) => (
                      <option key={f} value={f}>
                        {f.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="호실 (예: 1213)"
                    value={patchNum}
                    onChange={(e) => setPatchNum(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="변경된 강의실/실습실명"
                    value={patchName}
                    onChange={(e) => setPatchName(e.target.value)}
                  />
                  <button type="submit" className="hv-btn-naver">
                    <Plus size={14} /> v2 반영
                  </button>
                </form>

                <div className="hv-admin-list">
                  {patches.length === 0 ? (
                    <div className="hv-drop-empty">
                      아직 등록된 실시간 패치가 없습니다. 제보된 변경 사항을 위에서 추가하면 즉시 v2 지도에 반영됩니다.
                    </div>
                  ) : (
                    patches.map((p) => {
                      const bName = buildingOptions.find((b) => b.buildingId === p.buildingId)?.name || `${p.buildingId}관`;
                      return (
                        <div key={p.id} className="hv-patch-row">
                          <div>
                            <CheckCircle size={13} color="#03c75a" style={{ marginRight: 5, verticalAlign: -2 }} />
                            <strong>{bName}</strong> ({p.floorKey.toUpperCase()}) · <code>{p.num}</code> {p.name}
                          </div>
                          <button
                            type="button"
                            className="hv-icon-btn"
                            onClick={async () => {
                              await deleteRoomPatch(p.id);
                              await loadInbox();
                              onPatchesChanged();
                            }}
                          >
                            <Trash2 size={14} color="#ef4444" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
