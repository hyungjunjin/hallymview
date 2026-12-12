import React, { useMemo, useState } from 'react';
import { Box, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { formatFloorLabel, LangCode, UI_TEXT } from '../i18n/translations';
import { CampusPlace, CATEGORY_META, MatchedRoom } from '../types/campus';

interface Building3DViewProps {
  place: CampusPlace;
  activeFloorKey: string;
  selectedRoom: MatchedRoom | null;
  lang: LangCode;
  onSelectFloor: (floorKey: string) => void;
}

export const Building3DView: React.FC<Building3DViewProps> = ({
  place,
  activeFloorKey,
  selectedRoom,
  lang,
  onSelectFloor,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const t = UI_TEXT[lang];
  const accentColor = CATEGORY_META[place.category].color;

  // Stack highest floor on top -> lowest (B2/B1) at the bottom
  const stackedFloors = useMemo(() => [...place.floorGroups].reverse(), [place.floorGroups]);

  if (stackedFloors.length === 0) return null;

  const matchedFloorKey =
    selectedRoom && selectedRoom.building.id === place.id ? selectedRoom.floorKey : null;

  const previewFloorKey = hoveredKey || activeFloorKey || matchedFloorKey || stackedFloors[0].floorKey;
  const previewFloor = place.floorGroups.find((f) => f.floorKey === previewFloorKey);

  return (
    <div className="hv-b3d-card">
      <div className="hv-b3d-head">
        <div className="hv-b3d-title">
          <Box size={14} style={{ color: accentColor }} />
          <span>{t.view3DTitle}</span>
          {matchedFloorKey && selectedRoom && (
            <span className="hv-b3d-match-chip">
              <Sparkles size={11} />
              {t.view3DMatchedBadge(selectedRoom.num)}
            </span>
          )}
        </div>
        <button
          type="button"
          className="hv-b3d-toggle"
          onClick={() => setCollapsed((v) => !v)}
        >
          {collapsed ? (
            <>
              <ChevronDown size={13} /> {t.view3DShow}
            </>
          ) : (
            <>
              <ChevronUp size={13} /> {t.view3DHide}
            </>
          )}
        </button>
      </div>

      {!collapsed && (
        <div className="hv-b3d-body">
          {/* Isometric 3D Floor Stack */}
          <div className="hv-b3d-scene">
            <div className="hv-b3d-stack">
              {stackedFloors.map((fg, idx) => {
                const isBasement = fg.floorKey.startsWith('b');
                const isActive = fg.floorKey === activeFloorKey;
                const isMatched = fg.floorKey === matchedFloorKey;
                const isHovered = fg.floorKey === hoveredKey;
                const label = formatFloorLabel(fg.floorKey, lang);
                const sampleRoom = fg.rooms[0];

                return (
                  <button
                    key={fg.floorKey}
                    type="button"
                    className={`hv-b3d-slab ${isBasement ? 'is-basement' : ''} ${
                      isActive ? 'is-active' : ''
                    } ${isMatched ? 'is-matched' : ''} ${isHovered ? 'is-hovered' : ''}`}
                    style={
                      {
                        '--slab-accent': accentColor,
                        zIndex: stackedFloors.length - idx + (isHovered || isActive || isMatched ? 30 : 0),
                      } as React.CSSProperties
                    }
                    onMouseEnter={() => setHoveredKey(fg.floorKey)}
                    onMouseLeave={() => setHoveredKey((cur) => (cur === fg.floorKey ? null : cur))}
                    onFocus={() => setHoveredKey(fg.floorKey)}
                    onClick={() => onSelectFloor(fg.floorKey)}
                    aria-label={`${label} (${fg.rooms.length})`}
                  >
                    <span className="hv-b3d-slab-top">
                      <span className="hv-b3d-slab-floor">{label}</span>
                      <span className="hv-b3d-slab-meta">
                        {isMatched && selectedRoom
                          ? `🎯 ${selectedRoom.num}`
                          : sampleRoom
                            ? `${sampleRoom.num || sampleRoom.name.slice(0, 8)} · ${t.view3DRoomCount(fg.rooms.length)}`
                            : t.view3DRoomCount(fg.rooms.length)}
                      </span>
                    </span>
                    <span className="hv-b3d-slab-front" />
                    <span className="hv-b3d-slab-side" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Hovered / Selected Floor Info Side Pill */}
          <div className="hv-b3d-inspector">
            {previewFloor ? (
              <>
                <div className="hv-b3d-ins-top">
                  <strong>{formatFloorLabel(previewFloor.floorKey, lang)}</strong>
                  <span>{t.view3DRoomCount(previewFloor.rooms.length)}</span>
                </div>
                <div className="hv-b3d-ins-rooms">
                  {previewFloor.rooms.slice(0, 4).map((rm, i) => (
                    <div
                      key={`${rm.num}-${i}`}
                      className={`hv-b3d-ins-item ${
                        selectedRoom && selectedRoom.num === rm.num && rm.num ? 'is-hit' : ''
                      }`}
                    >
                      {rm.num && <code>{rm.num}</code>}
                      <span>{rm.name || '—'}</span>
                    </div>
                  ))}
                  {previewFloor.rooms.length > 4 && (
                    <div className="hv-b3d-ins-more">+{previewFloor.rooms.length - 4}</div>
                  )}
                </div>
                <div className="hv-b3d-hint">{t.view3DHint}</div>
              </>
            ) : (
              <div className="hv-b3d-hint">{t.view3DHint}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
