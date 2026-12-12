import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  CornerRightDown,
  CornerRightUp,
  LocateFixed,
  MapPin,
  MoveHorizontal,
  X,
} from 'lucide-react';
import { resolveMapAssetUrl } from '../api/streetview';
import { StreetLinkDirection, StreetViewLink, StreetViewNode } from '../types/campus';
import { haversineMeters } from '../utils/campusSearch';

interface StreetViewModalProps {
  nodes: StreetViewNode[];
  initialNodeId: string;
  onClose: () => void;
  onFocusOnMap?: (node: StreetViewNode) => void;
}

export const StreetViewModal: React.FC<StreetViewModalProps> = ({
  nodes,
  initialNodeId,
  onClose,
  onFocusOnMap,
}) => {
  const [currentId, setCurrentId] = useState(initialNodeId);
  const [transitioning, setTransitioning] = useState(false);

  // 360 panorama horizontal drag state
  const [panoOffset, setPanoOffset] = useState(0);
  const dragRef = useRef<{ active: boolean; startX: number; baseOffset: number }>({
    active: false,
    startX: 0,
    baseOffset: 0,
  });

  // Live GPS tracking state
  const [gpsFollow, setGpsFollow] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const current = byId.get(currentId) || nodes[0] || null;

  const navigateTo = useCallback(
    (nextId: string) => {
      if (!byId.has(nextId) || nextId === currentId) return;
      setTransitioning(true);
      window.setTimeout(() => {
        setCurrentId(nextId);
        setPanoOffset(0);
        setTransitioning(false);
      }, 150);
    },
    [byId, currentId],
  );

  // Keyboard navigation (Arrow keys + Escape)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (!current) return;
      const dirMap: Record<string, StreetLinkDirection> = {
        ArrowUp: 'forward',
        ArrowDown: 'backward',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const dir = dirMap[e.key];
      if (!dir) return;
      const hit = current.links.find((l) => l.direction === dir);
      if (hit) {
        e.preventDefault();
        navigateTo(hit.targetId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, navigateTo, onClose]);

  // Real-time GPS auto-follow using watchPosition
  useEffect(() => {
    if (!gpsFollow) {
      setGpsStatus(null);
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus('이 브라우저에서는 GPS 추적을 지원하지 않습니다.');
      setGpsFollow(false);
      return;
    }

    setGpsStatus('GPS 위치 수신 중...');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let nearest: StreetViewNode | null = null;
        let minDist = Infinity;
        for (const n of nodes) {
          const d = haversineMeters(lat, lng, n.lat, n.lng);
          if (d < minDist) {
            minDist = d;
            nearest = n;
          }
        }
        if (nearest) {
          setGpsStatus(`가장 가까운 지점: ${nearest.title} (${minDist}m)`);
          if (minDist <= 22 && nearest.id !== currentId) {
            navigateTo(nearest.id);
          }
        }
      },
      () => {
        setGpsStatus('GPS 권한을 허용해 주세요.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsFollow, nodes, currentId, navigateTo]);

  if (!current) return null;

  const imgSrc = resolveMapAssetUrl(current.imageUrl);
  const linksByDir = (dir: StreetLinkDirection) =>
    current.links.filter((l) => l.direction === dir && byId.has(l.targetId));

  const forwardLinks = linksByDir('forward');
  const backwardLinks = linksByDir('backward');
  const leftLinks = linksByDir('left');
  const rightLinks = linksByDir('right');
  const verticalLinks = [...linksByDir('up'), ...linksByDir('down')];

  const renderDirBtn = (lnk: StreetViewLink, icon: React.ReactNode, cls: string) => {
    const target = byId.get(lnk.targetId);
    return (
      <button
        key={`${lnk.targetId}-${lnk.direction}`}
        type="button"
        className={`hv-sv-nav-btn ${cls}`}
        onClick={() => navigateTo(lnk.targetId)}
      >
        {icon}
        <span>{lnk.label || target?.title || '이동'}</span>
      </button>
    );
  };

  return (
    <div className="hv-sv-overlay">
      {/* Top HUD */}
      <div className="hv-sv-topbar">
        <div className="hv-sv-title-group">
          <Camera size={17} color="#38bdf8" />
          <div>
            <strong>{current.title}</strong>
            <span>
              {current.floorLabel || '실외'}
              {current.description ? ` · ${current.description}` : ''}
            </span>
          </div>
        </div>

        <div className="hv-sv-top-actions">
          <button
            type="button"
            className={`hv-sv-hud-btn ${gpsFollow ? 'is-on' : ''}`}
            onClick={() => setGpsFollow((v) => !v)}
          >
            <LocateFixed size={15} />
            <span>{gpsFollow ? 'GPS 자동이동 ON' : 'GPS 실시간 추적'}</span>
          </button>
          {onFocusOnMap && (
            <button
              type="button"
              className="hv-sv-hud-btn"
              onClick={() => {
                onFocusOnMap(current);
                onClose();
              }}
            >
              <MapPin size={15} />
              <span>지도 위치</span>
            </button>
          )}
          <button type="button" className="hv-sv-close-btn" onClick={onClose} title="닫기 (Esc)">
            <X size={20} />
          </button>
        </div>
      </div>

      {gpsStatus && <div className="hv-sv-gps-pill">{gpsStatus}</div>}

      {/* Main Photo / 360 Panorama Stage */}
      <div
        className={`hv-sv-stage ${transitioning ? 'is-transitioning' : ''} ${
          current.mode === 'panorama360' ? 'is-pano' : ''
        }`}
        onPointerDown={(e) => {
          if (current.mode !== 'panorama360') return;
          dragRef.current = { active: true, startX: e.clientX, baseOffset: panoOffset };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          setPanoOffset(dragRef.current.baseOffset + (e.clientX - dragRef.current.startX) * 1.4);
        }}
        onPointerUp={() => {
          dragRef.current.active = false;
        }}
      >
        {current.mode === 'panorama360' ? (
          <>
            <div
              className="hv-sv-pano-canvas"
              style={{
                backgroundImage: `url("${imgSrc}")`,
                backgroundPosition: `${panoOffset}px center`,
              }}
            />
            <div className="hv-sv-pano-hint">
              <MoveHorizontal size={14} /> 좌우로 드래그해 360° 둘러보기
            </div>
          </>
        ) : (
          <img src={imgSrc} alt={current.title} className="hv-sv-photo" draggable={false} />
        )}

        {/* Directional Street-View Arrows */}
        {forwardLinks.length > 0 && (
          <div className="hv-sv-dir-slot is-forward">
            {forwardLinks.map((lnk) => renderDirBtn(lnk, <ArrowUp size={20} />, 'forward'))}
          </div>
        )}
        {leftLinks.length > 0 && (
          <div className="hv-sv-dir-slot is-left">
            {leftLinks.map((lnk) => renderDirBtn(lnk, <ArrowLeft size={18} />, 'side'))}
          </div>
        )}
        {rightLinks.length > 0 && (
          <div className="hv-sv-dir-slot is-right">
            {rightLinks.map((lnk) => renderDirBtn(lnk, <ArrowRight size={18} />, 'side'))}
          </div>
        )}
        {verticalLinks.length > 0 && (
          <div className="hv-sv-dir-slot is-vertical">
            {verticalLinks.map((lnk) =>
              renderDirBtn(
                lnk,
                lnk.direction === 'up' ? <CornerRightUp size={16} /> : <CornerRightDown size={16} />,
                'vertical',
              ),
            )}
          </div>
        )}
        {backwardLinks.length > 0 && (
          <div className="hv-sv-dir-slot is-backward">
            {backwardLinks.map((lnk) => renderDirBtn(lnk, <ArrowDown size={17} />, 'backward'))}
          </div>
        )}
      </div>

      {/* Bottom Connected / Nearby Filmstrip */}
      <div className="hv-sv-bottom-strip">
        {nodes.map((n, idx) => (
          <button
            key={n.id}
            type="button"
            className={`hv-sv-strip-item ${n.id === current.id ? 'active' : ''}`}
            onClick={() => navigateTo(n.id)}
          >
            <img src={resolveMapAssetUrl(n.imageUrl)} alt={n.title} />
            <span>
              {idx + 1}. {n.title}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
};
