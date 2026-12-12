import React, { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  ArrowLeft,
  Camera,
  CheckCircle,
  Crosshair,
  Eye,
  Inbox,
  Link2,
  Lock,
  LogOut,
  MapPin,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  UploadCloud,
  Wrench,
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
import {
  autoLinkStreetViewNodes,
  deleteStreetViewNode,
  DIRECTION_META,
  resolveMapAssetUrl,
  updateStreetViewNode,
  uploadStreetViewPhoto,
} from '../api/streetview';
import { HALLYM_CENTER } from '../data/campusVersions';
import {
  CampusPlace,
  InquiryRecord,
  InquiryStatus,
  RoomPatchRecord,
  StreetLinkDirection,
  StreetPhotoMode,
  StreetViewNode,
} from '../types/campus';

interface AdminPageProps {
  places: CampusPlace[];
  streetNodes: StreetViewNode[];
  isAdmin: boolean;
  adminName: string | null;
  onAuthChange: (authenticated: boolean, username: string | null, openCount: number) => void;
  onPatchesChanged: () => void;
  onStreetNodesChanged: () => Promise<void>;
  onPreviewStreetNode: (nodeId: string) => void;
  onBackToMap: () => void;
}

const STATUS_META: Record<InquiryStatus, { label: string; cls: string }> = {
  open: { label: '미확인', cls: 'red' },
  in_progress: { label: '처리중', cls: 'amber' },
  resolved: { label: '반영완료', cls: 'green' },
  dismissed: { label: '보류', cls: 'gray' },
};

export const AdminPage: React.FC<AdminPageProps> = ({
  places,
  streetNodes,
  isAdmin,
  adminName,
  onAuthChange,
  onPatchesChanged,
  onStreetNodesChanged,
  onPreviewStreetNode,
  onBackToMap,
}) => {
  // Login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Active tab
  const [tab, setTab] = useState<'streetview' | 'inquiries' | 'patches'>('streetview');
  const [notice, setNotice] = useState<string | null>(null);

  // Inquiries & Patches state
  const [statusFilter, setStatusFilter] = useState<'all' | InquiryStatus>('all');
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [patches, setPatches] = useState<RoomPatchRecord[]>([]);
  const [patchBuildingId, setPatchBuildingId] = useState<number>(1);
  const [patchFloor, setPatchFloor] = useState('1f');
  const [patchNum, setPatchNum] = useState('');
  const [patchName, setPatchName] = useState('');

  // Street View Upload state
  const [uploadBuildingId, setUploadBuildingId] = useState<string>('');
  const [uploadFloorLabel, setUploadFloorLabel] = useState('실외');
  const [uploadMode, setUploadMode] = useState<StreetPhotoMode>('standard');
  const [autoLinkOnUpload, setAutoLinkOnUpload] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ current: number; total: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Selected Street View Node editor
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [pickCoordMode, setPickCoordMode] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editBuildingId, setEditBuildingId] = useState<string>('');
  const [editFloorLabel, setEditFloorLabel] = useState('실외');
  const [editMode, setEditMode] = useState<StreetPhotoMode>('standard');
  const [editLat, setEditLat] = useState<string>(String(HALLYM_CENTER.lat));
  const [editLng, setEditLng] = useState<string>(String(HALLYM_CENTER.lng));
  const [savingNode, setSavingNode] = useState(false);

  // Link builder state
  const [linkTargetId, setLinkTargetId] = useState('');
  const [linkDirection, setLinkDirection] = useState<StreetLinkDirection>('forward');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkBidirectional, setLinkBidirectional] = useState(true);

  // Mini Leaflet Map refs
  const mapElRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const selectedNode = streetNodes.find((n) => n.id === selectedNodeId) || null;
  const buildingOptions = places.filter((p) => typeof p.buildingId === 'number');

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      const data = await fetchAdminInquiries();
      setInquiries(data.inquiries);
      setPatches(data.roomPatches);
      onAuthChange(true, adminName, data.openCount);
    } catch {
      onAuthChange(false, null, 0);
    }
  }, [adminName, onAuthChange]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminData();
      onStreetNodesChanged();
    }
  }, [isAdmin, loadAdminData, onStreetNodesChanged]);

  // Sync editor fields when selectedNode changes
  useEffect(() => {
    if (!selectedNode) return;
    setEditTitle(selectedNode.title);
    setEditDesc(selectedNode.description || '');
    setEditBuildingId(selectedNode.buildingId ? String(selectedNode.buildingId) : '');
    setEditFloorLabel(selectedNode.floorLabel || '실외');
    setEditMode(selectedNode.mode);
    setEditLat(String(selectedNode.lat));
    setEditLng(String(selectedNode.lng));
    setLinkTargetId('');
    setLinkLabel('');
  }, [selectedNode]);

  // Initialize Leaflet mini-map on StreetView tab
  useEffect(() => {
    if (!isAdmin || tab !== 'streetview' || !mapElRef.current) return;
    if (mapRef.current) return;

    const map = L.map(mapElRef.current, {
      center: [HALLYM_CENTER.lat, HALLYM_CENTER.lng],
      zoom: 17,
      minZoom: 15,
      maxZoom: 19,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, [isAdmin, tab]);

  // Handle map click for coordinate picking
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (!pickCoordMode) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      setEditLat(String(lat));
      setEditLng(String(lng));
      setPickCoordMode(false);
      showNotice(`좌표가 선택되었습니다 (${lat}, ${lng}). '저장'을 눌러 반영하세요.`);
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [pickCoordMode, showNotice]);

  // Render buildings + street nodes + link polylines on admin mini-map
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();

    // Subtle reference building dots
    for (const b of buildingOptions) {
      L.circleMarker([b.lat, b.lng], {
        radius: 4,
        color: '#64748b',
        fillColor: '#94a3b8',
        fillOpacity: 0.55,
        weight: 1,
      })
        .bindTooltip(`${b.buildingNo}관 ${b.name}`, { direction: 'top' })
        .addTo(group);
    }

    // Link lines between street-view nodes
    const byId = new Map(streetNodes.map((n) => [n.id, n]));
    const drawnPairs = new Set<string>();
    for (const node of streetNodes) {
      for (const lnk of node.links) {
        const target = byId.get(lnk.targetId);
        if (!target) continue;
        const pairKey = [node.id, target.id].sort().join(':');
        if (drawnPairs.has(pairKey)) continue;
        drawnPairs.add(pairKey);
        L.polyline(
          [
            [node.lat, node.lng],
            [target.lat, target.lng],
          ],
          { color: '#0ea5e9', weight: 3.5, dashArray: '6 6', opacity: 0.85 },
        ).addTo(group);
      }
    }

    // Street-view camera markers
    streetNodes.forEach((node, index) => {
      const isSel = node.id === selectedNodeId;
      const icon = L.divIcon({
        className: 'hv-leaflet-icon',
        html: `<div class="hv-sv-pin ${isSel ? 'is-selected' : ''}"><span>${index + 1}</span></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      L.marker([node.lat, node.lng], { icon, zIndexOffset: isSel ? 900 : 300 })
        .bindTooltip(`${index + 1}. ${node.title} (${node.floorLabel || '실외'})`)
        .on('click', () => {
          setSelectedNodeId(node.id);
          map.panTo([node.lat, node.lng]);
        })
        .addTo(group);
    });
  }, [streetNodes, selectedNodeId, buildingOptions]);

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

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      showNotice('이미지 파일(JPG, PNG, WebP 등)을 선택해 주세요.');
      return;
    }

    // Use selected building's coordinate as fallback when photo has no EXIF GPS
    const fallbackBuilding = buildingOptions.find((b) => String(b.buildingId) === uploadBuildingId);
    const fallbackLat = fallbackBuilding?.lat ?? HALLYM_CENTER.lat;
    const fallbackLng = fallbackBuilding?.lng ?? HALLYM_CENTER.lng;

    setUploadProgress({ current: 0, total: files.length });
    const uploaded: StreetViewNode[] = [];
    let exifCount = 0;

    for (let i = 0; i < files.length; i++) {
      setUploadProgress({ current: i + 1, total: files.length });
      try {
        const node = await uploadStreetViewPhoto({
          file: files[i],
          buildingId: uploadBuildingId ? Number(uploadBuildingId) : '',
          floorLabel: uploadFloorLabel,
          mode: uploadMode,
          lat: fallbackLat,
          lng: fallbackLng,
        });
        uploaded.push(node);
        if (node.exifDetected) exifCount++;
      } catch (err) {
        showNotice(`"${files[i].name}" 업로드 실패: ${err instanceof Error ? err.message : '오류'}`);
      }
    }

    if (autoLinkOnUpload && uploaded.length >= 2) {
      try {
        await autoLinkStreetViewNodes(uploaded.map((n) => n.id));
      } catch {
        // ignore
      }
    }

    setUploadProgress(null);
    await onStreetNodesChanged();
    if (uploaded.length > 0) {
      setSelectedNodeId(uploaded[0].id);
      if (mapRef.current) {
        mapRef.current.flyTo([uploaded[0].lat, uploaded[0].lng], 18, { duration: 0.4 });
      }
      showNotice(
        `${uploaded.length}장 업로드 완료! (EXIF GPS 자동인식 ${exifCount}장${
          autoLinkOnUpload && uploaded.length >= 2 ? ' · 화살표 자동연결 완료' : ''
        })`,
      );
    }
  };

  const handleSaveSelectedNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode) return;
    setSavingNode(true);
    try {
      await updateStreetViewNode(selectedNode.id, {
        title: editTitle.trim() || selectedNode.title,
        description: editDesc.trim(),
        buildingId: editBuildingId ? Number(editBuildingId) : null,
        floorLabel: editFloorLabel.trim() || '실외',
        mode: editMode,
        lat: Number(editLat),
        lng: Number(editLng),
      });
      await onStreetNodesChanged();
      showNotice('지점 정보가 저장되었습니다.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : '저장 실패');
    } finally {
      setSavingNode(false);
    }
  };

  const handleAddLink = async () => {
    if (!selectedNode || !linkTargetId) return;
    const targetNode = streetNodes.find((n) => n.id === linkTargetId);
    if (!targetNode) return;

    const nextLinks = [
      ...selectedNode.links.filter((l) => l.targetId !== targetNode.id),
      {
        targetId: targetNode.id,
        direction: linkDirection,
        label: linkLabel.trim() || targetNode.title,
      },
    ];
    await updateStreetViewNode(selectedNode.id, { links: nextLinks });

    if (linkBidirectional) {
      const opposite = DIRECTION_META[linkDirection].opposite;
      const revLinks = [
        ...targetNode.links.filter((l) => l.targetId !== selectedNode.id),
        {
          targetId: selectedNode.id,
          direction: opposite,
          label: selectedNode.title,
        },
      ];
      await updateStreetViewNode(targetNode.id, { links: revLinks });
    }

    setLinkTargetId('');
    setLinkLabel('');
    await onStreetNodesChanged();
    showNotice(
      `"${selectedNode.title}" → "${targetNode.title}" 화살표를 연결했습니다.${
        linkBidirectional ? ' (양방향)' : ''
      }`,
    );
  };

  const handleRemoveLink = async (targetId: string) => {
    if (!selectedNode) return;
    const nextLinks = selectedNode.links.filter((l) => l.targetId !== targetId);
    await updateStreetViewNode(selectedNode.id, { links: nextLinks });
    await onStreetNodesChanged();
    showNotice('화살표 연결을 제거했습니다.');
  };

  const handleDeleteNode = async (id: string) => {
    if (!window.confirm('이 거리뷰 사진과 연결 링크를 삭제할까요?')) return;
    await deleteStreetViewNode(id);
    if (selectedNodeId === id) setSelectedNodeId(null);
    await onStreetNodesChanged();
    showNotice('거리뷰 지점을 삭제했습니다.');
  };

  const handleStatusChange = async (id: string, status: InquiryStatus) => {
    await updateAdminInquiry(id, { status });
    await loadAdminData();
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
    await loadAdminData();
    onPatchesChanged();
    showNotice('v2 실시간 강의실 패치가 반영되었습니다.');
  };

  const filteredInquiries =
    statusFilter === 'all' ? inquiries : inquiries.filter((i) => i.status === statusFilter);

  return (
    <div className="hv-admin-page">
      {/* Admin Top Header */}
      <header className="hv-admin-topbar">
        <div className="hv-admin-topbar-left">
          <button type="button" className="hv-btn-secondary" onClick={onBackToMap}>
            <ArrowLeft size={15} /> 지도로 돌아가기
          </button>
          <div className="hv-admin-brand">
            <Shield size={18} color="#1d4ed8" />
            <span>HallymView 관리자 모드</span>
            <code>/map/admin</code>
          </div>
        </div>

        {isAdmin && (
          <div className="hv-admin-topbar-right">
            <span className="hv-admin-user-pill">{adminName}</span>
            <button
              type="button"
              className="hv-btn-secondary"
              onClick={() => {
                loadAdminData();
                onStreetNodesChanged();
              }}
            >
              <RefreshCw size={14} /> 새로고침
            </button>
            <button type="button" className="hv-btn-secondary" onClick={handleLogout}>
              <LogOut size={14} /> 로그아웃
            </button>
          </div>
        )}
      </header>

      {notice && <div className="hv-admin-notice">{notice}</div>}

      {!isAdmin ? (
        <main className="hv-admin-login-wrap">
          <form className="hv-admin-login-card hv-key-form" onSubmit={handleLogin}>
            <div className="hv-admin-login-head">
              <Lock size={22} color="#1d4ed8" />
              <h2>HallymView 관리자 로그인</h2>
              <p>거리뷰 사진 업로드, 사용자 오류 제보 관리, v2 실시간 강의실 패치를 관리합니다.</p>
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
              {loggingIn ? '로그인 중...' : '관리자 모드 들어가기'}
            </button>
          </form>
        </main>
      ) : (
        <main className="hv-admin-body">
          {/* Navigation Tabs */}
          <div className="hv-admin-main-tabs">
            <button
              type="button"
              className={tab === 'streetview' ? 'active' : ''}
              onClick={() => setTab('streetview')}
            >
              <Camera size={16} /> 거리뷰 사진 업로드·관리 ({streetNodes.length})
            </button>
            <button
              type="button"
              className={tab === 'inquiries' ? 'active' : ''}
              onClick={() => setTab('inquiries')}
            >
              <Inbox size={16} /> 사용자 오류 제보 ({inquiries.length})
            </button>
            <button
              type="button"
              className={tab === 'patches' ? 'active' : ''}
              onClick={() => setTab('patches')}
            >
              <Wrench size={16} /> v2 실시간 강의실 패치 ({patches.length})
            </button>
          </div>

          {/* ==================== TAB 1: STREET VIEW UPLOADER & MANAGER ==================== */}
          {tab === 'streetview' && (
            <div className="hv-sv-admin-stack">
              {/* Upload Dropzone Card */}
              <section className="hv-admin-card">
                <div className="hv-admin-card-head">
                  <h3>
                    <UploadCloud size={18} color="#03c75a" /> 거리뷰 사진 웹 업로드 (스마트폰·PC)
                  </h3>
                  <span className="hv-admin-hint">
                    원본 사진(위치 태그 ON)을 올리면 EXIF GPS 좌표가 자동으로 지도에 꽂힙니다!
                  </span>
                </div>

                <div className="hv-sv-upload-options">
                  <div>
                    <label>연결 건물 (선택)</label>
                    <select
                      className="hv-select"
                      value={uploadBuildingId}
                      onChange={(e) => setUploadBuildingId(e.target.value)}
                    >
                      <option value="">실외 캠퍼스 길 / 미지정</option>
                      {buildingOptions.map((b) => (
                        <option key={b.id} value={String(b.buildingId)}>
                          [{b.buildingNo}관] {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>구역 / 층</label>
                    <input
                      type="text"
                      className="hv-input"
                      placeholder="예: 실외, 1층, 2층 복도"
                      value={uploadFloorLabel}
                      onChange={(e) => setUploadFloorLabel(e.target.value)}
                    />
                  </div>
                  <div>
                    <label>사진 형식</label>
                    <select
                      className="hv-select"
                      value={uploadMode}
                      onChange={(e) => setUploadMode(e.target.value as StreetPhotoMode)}
                    >
                      <option value="standard">일반 스마트폰 광각 사진</option>
                      <option value="panorama360">360° 파노라마 사진 (2:1)</option>
                    </select>
                  </div>
                  <label className="hv-check-inline">
                    <input
                      type="checkbox"
                      checked={autoLinkOnUpload}
                      onChange={(e) => setAutoLinkOnUpload(e.target.checked)}
                    />
                    <span>여러 장 올릴 때 순서대로 앞↔뒤 자동 연결</span>
                  </label>
                </div>

                <div
                  className={`hv-dropzone ${dragging ? 'is-drag' : ''}`}
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    if (e.dataTransfer.files?.length) {
                      handleFilesSelected(e.dataTransfer.files);
                    }
                  }}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleFilesSelected(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
                  {uploadProgress ? (
                    <div className="hv-upload-busy">
                      <strong>
                        업로드 중... ({uploadProgress.current} / {uploadProgress.total})
                      </strong>
                      <div className="hv-progress-bar">
                        <div
                          style={{
                            width: `${Math.round((uploadProgress.current / uploadProgress.total) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <UploadCloud size={32} color="#03c75a" />
                      <strong>여기를 클릭하거나 사진을 여러 장 드래그해서 놓으세요</strong>
                      <span>JPG / PNG / WebP / HEIC (장당 최대 25MB · 원본 EXIF GPS 자동 추출)</span>
                    </>
                  )}
                </div>
              </section>

              {/* Map + Node Inspector Grid */}
              <div className="hv-sv-workspace">
                {/* Left: Interactive Map */}
                <section className="hv-admin-card hv-sv-map-card">
                  <div className="hv-admin-card-head">
                    <h3>
                      <MapPin size={17} color="#0ea5e9" /> 거리뷰 지점 & 경로 지도 ({streetNodes.length}개)
                    </h3>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {selectedNode && (
                        <button
                          type="button"
                          className={`hv-btn-secondary ${pickCoordMode ? 'is-picking' : ''}`}
                          onClick={() => setPickCoordMode((v) => !v)}
                        >
                          <Crosshair size={14} />
                          {pickCoordMode ? '지도에서 위치를 클릭하세요...' : '지도 클릭으로 위치 수정'}
                        </button>
                      )}
                    </div>
                  </div>
                  <div
                    ref={mapElRef}
                    className={`hv-admin-minimap ${pickCoordMode ? 'is-picking' : ''}`}
                  />
                </section>

                {/* Right: Selected Node Editor */}
                <section className="hv-admin-card hv-sv-editor-card">
                  {!selectedNode ? (
                    <div className="hv-drop-empty" style={{ padding: '48px 16px' }}>
                      위에서 사진을 업로드하거나 지도·목록에서 지점을 선택하면 이름, 좌표, 이동 화살표를 편집할 수 있습니다.
                    </div>
                  ) : (
                    <>
                      <div className="hv-admin-card-head">
                        <h3>선택 지점 편집</h3>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="hv-btn-naver"
                            style={{ flex: 'none', padding: '6px 11px' }}
                            onClick={() => onPreviewStreetNode(selectedNode.id)}
                          >
                            <Eye size={14} /> 거리뷰 미리보기
                          </button>
                          <button
                            type="button"
                            className="hv-btn-secondary"
                            style={{ color: '#dc2626' }}
                            onClick={() => handleDeleteNode(selectedNode.id)}
                          >
                            <Trash2 size={14} /> 삭제
                          </button>
                        </div>
                      </div>

                      <div className="hv-sv-preview-wrap">
                        <img src={resolveMapAssetUrl(selectedNode.imageUrl)} alt={selectedNode.title} />
                        <span className={`hv-tag ${selectedNode.exifDetected ? 'green' : 'amber'}`}>
                          {selectedNode.exifDetected ? 'EXIF GPS 자동 인식됨' : '수동 좌표 (지도 클릭 조정 가능)'}
                        </span>
                      </div>

                      <form className="hv-key-form" onSubmit={handleSaveSelectedNode}>
                        <div className="hv-form-two">
                          <div>
                            <label>지점 이름</label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                            />
                          </div>
                          <div>
                            <label>구역 / 층</label>
                            <input
                              type="text"
                              value={editFloorLabel}
                              onChange={(e) => setEditFloorLabel(e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="hv-form-two">
                          <div>
                            <label>연결 건물</label>
                            <select
                              className="hv-select"
                              value={editBuildingId}
                              onChange={(e) => setEditBuildingId(e.target.value)}
                            >
                              <option value="">실외 캠퍼스 길</option>
                              {buildingOptions.map((b) => (
                                <option key={b.id} value={String(b.buildingId)}>
                                  [{b.buildingNo}관] {b.name}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label>사진 형식</label>
                            <select
                              className="hv-select"
                              value={editMode}
                              onChange={(e) => setEditMode(e.target.value as StreetPhotoMode)}
                            >
                              <option value="standard">일반 사진</option>
                              <option value="panorama360">360° 파노라마</option>
                            </select>
                          </div>
                        </div>

                        <div className="hv-form-two">
                          <div>
                            <label>위도 (lat)</label>
                            <input
                              type="text"
                              value={editLat}
                              onChange={(e) => setEditLat(e.target.value)}
                            />
                          </div>
                          <div>
                            <label>경도 (lng)</label>
                            <input
                              type="text"
                              value={editLng}
                              onChange={(e) => setEditLng(e.target.value)}
                            />
                          </div>
                        </div>

                        <div>
                          <label>안내 설명 (선택)</label>
                          <input
                            type="text"
                            placeholder="예: 정문에서 공학관 올라가는 언덕 입구"
                            value={editDesc}
                            onChange={(e) => setEditDesc(e.target.value)}
                          />
                        </div>

                        <button type="submit" className="hv-btn-naver" disabled={savingNode}>
                          <Save size={14} /> {savingNode ? '저장 중...' : '지점 정보 저장'}
                        </button>
                      </form>

                      {/* Arrow Link Editor */}
                      <div className="hv-link-box">
                        <div className="hv-mini-label">
                          <Link2 size={12} style={{ verticalAlign: -2, marginRight: 4 }} />
                          이동 화살표 연결 ({selectedNode.links.length}개)
                        </div>
                        <div className="hv-link-add-row">
                          <select
                            className="hv-select"
                            value={linkDirection}
                            onChange={(e) => setLinkDirection(e.target.value as StreetLinkDirection)}
                          >
                            {(Object.keys(DIRECTION_META) as StreetLinkDirection[]).map((d) => (
                              <option key={d} value={d}>
                                {DIRECTION_META[d].label}
                              </option>
                            ))}
                          </select>
                          <select
                            className="hv-select"
                            value={linkTargetId}
                            onChange={(e) => setLinkTargetId(e.target.value)}
                          >
                            <option value="">다음 지점 선택...</option>
                            {streetNodes
                              .filter((n) => n.id !== selectedNode.id)
                              .map((n, idx) => (
                                <option key={n.id} value={n.id}>
                                  {idx + 1}. {n.title} ({n.floorLabel || '실외'})
                                </option>
                              ))}
                          </select>
                          <button
                            type="button"
                            className="hv-btn-naver"
                            style={{ flex: 'none' }}
                            disabled={!linkTargetId}
                            onClick={handleAddLink}
                          >
                            <Plus size={14} /> 연결
                          </button>
                        </div>
                        <div className="hv-link-extra-row">
                          <input
                            type="text"
                            className="hv-input"
                            placeholder="화살표 문구 (비우면 대상 지점명)"
                            value={linkLabel}
                            onChange={(e) => setLinkLabel(e.target.value)}
                          />
                          <label className="hv-check-inline">
                            <input
                              type="checkbox"
                              checked={linkBidirectional}
                              onChange={(e) => setLinkBidirectional(e.target.checked)}
                            />
                            <span>양방향 자동 연결</span>
                          </label>
                        </div>

                        {selectedNode.links.length > 0 && (
                          <div className="hv-link-list">
                            {selectedNode.links.map((lnk) => {
                              const t = streetNodes.find((n) => n.id === lnk.targetId);
                              return (
                                <div key={`${lnk.targetId}-${lnk.direction}`} className="hv-link-item">
                                  <span>
                                    <strong>{DIRECTION_META[lnk.direction]?.label || lnk.direction}</strong> →{' '}
                                    {lnk.label || t?.title || lnk.targetId}
                                  </span>
                                  <button
                                    type="button"
                                    className="hv-icon-btn"
                                    onClick={() => handleRemoveLink(lnk.targetId)}
                                  >
                                    <Trash2 size={13} color="#ef4444" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </section>
              </div>

              {/* Uploaded Street View Nodes Gallery */}
              <section className="hv-admin-card">
                <div className="hv-admin-card-head">
                  <h3>등록된 거리뷰 지점 목록 ({streetNodes.length}개)</h3>
                  {streetNodes.length >= 2 && (
                    <button
                      type="button"
                      className="hv-btn-secondary"
                      onClick={async () => {
                        await autoLinkStreetViewNodes(streetNodes.map((n) => n.id));
                        await onStreetNodesChanged();
                        showNotice('등록된 지점들을 순서대로 양방향 자동 연결했습니다.');
                      }}
                    >
                      <Link2 size={14} /> 전체 순서대로 자동 연결
                    </button>
                  )}
                </div>

                {streetNodes.length === 0 ? (
                  <div className="hv-drop-empty">
                    아직 등록된 거리뷰 사진이 없습니다. 위 업로드 영역에 캠퍼스 사진을 올려보세요!
                  </div>
                ) : (
                  <div className="hv-sv-grid">
                    {streetNodes.map((node, idx) => (
                      <div
                        key={node.id}
                        className={`hv-sv-card ${selectedNodeId === node.id ? 'is-selected' : ''}`}
                        onClick={() => {
                          setSelectedNodeId(node.id);
                          if (mapRef.current) mapRef.current.panTo([node.lat, node.lng]);
                        }}
                      >
                        <div className="hv-sv-thumb">
                          <img src={resolveMapAssetUrl(node.imageUrl)} alt={node.title} loading="lazy" />
                          <span className="hv-sv-idx">#{idx + 1}</span>
                          {node.mode === 'panorama360' && <span className="hv-sv-360">360°</span>}
                        </div>
                        <div className="hv-sv-meta">
                          <strong>{node.title}</strong>
                          <span>
                            {node.floorLabel || '실외'} · 화살표 {node.links.length}개 ·{' '}
                            {node.exifDetected ? 'GPS' : '수동'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ==================== TAB 2: INQUIRIES ==================== */}
          {tab === 'inquiries' && (
            <section className="hv-admin-card">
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
              <div className="hv-admin-list" style={{ maxHeight: '65vh' }}>
                {filteredInquiries.length === 0 ? (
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
                          {new Date(inq.createdAt).toLocaleString('ko-KR')}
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
                            onClick={async () => {
                              await deleteAdminInquiry(inq.id);
                              await loadAdminData();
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
            </section>
          )}

          {/* ==================== TAB 3: LIVE V2 ROOM PATCHES ==================== */}
          {tab === 'patches' && (
            <section className="hv-admin-card">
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

              <div className="hv-admin-list" style={{ maxHeight: '60vh' }}>
                {patches.length === 0 ? (
                  <div className="hv-drop-empty">아직 등록된 실시간 강의실 패치가 없습니다.</div>
                ) : (
                  patches.map((p) => {
                    const bName =
                      buildingOptions.find((b) => b.buildingId === p.buildingId)?.name || `${p.buildingId}관`;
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
                            await loadAdminData();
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
            </section>
          )}
        </main>
      )}
    </div>
  );
};
