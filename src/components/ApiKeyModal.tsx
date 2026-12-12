import React, { useState } from 'react';
import { ExternalLink, KeyRound, X } from 'lucide-react';

interface ApiKeyModalProps {
  currentKey: string;
  engine: 'naver' | 'fallback';
  authError?: string;
  onSave: (key: string) => void;
  onClose: () => void;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  currentKey,
  engine,
  authError,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState(currentKey);

  return (
    <div className="hv-modal-backdrop" onClick={onClose}>
      <div className="hv-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="hv-modal-head">
          <div className="hv-modal-title">
            <KeyRound size={18} />
            <span>네이버 지도 API 키 설정</span>
          </div>
          <button type="button" className="hv-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className={`hv-engine-banner ${engine === 'naver' ? 'ok' : 'warn'}`}>
          {engine === 'naver'
            ? '현재 네이버 지도 v3 (NCP) 엔진으로 동작 중입니다.'
            : '현재 무료 폴백 지도(OSM)로 표시 중입니다. NCP Client ID를 입력하면 네이버 지도로 즉시 전환됩니다.'}
        </div>

        {authError && <div className="hv-error-box">{authError}</div>}

        <form
          className="hv-key-form"
          onSubmit={(e) => {
            e.preventDefault();
            onSave(draft.trim());
            onClose();
          }}
        >
          <label htmlFor="ncp-key">Naver Cloud Platform Client ID (`ncpKeyId`)</label>
          <input
            id="ncp-key"
            type="text"
            placeholder="예: abcd1234ef"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <p className="hv-key-help">
            발급: Naver Cloud Platform 콘솔 → Maps (Web Dynamic Map) 등록 후 Web 서비스 URL에 현재 주소(
            <code>{window.location.origin}</code>)를 추가하세요. <code>.env</code>의{' '}
            <code>VITE_NAVER_MAP_CLIENT_ID</code>로 고정 설정할 수도 있습니다.
          </p>
          <div className="hv-modal-actions">
            <a
              href="https://console.ncloud.com/"
              target="_blank"
              rel="noreferrer"
              className="hv-btn-secondary"
            >
              <ExternalLink size={14} /> NCP 콘솔 열기
            </a>
            <button type="submit" className="hv-btn-naver">
              적용하기
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
