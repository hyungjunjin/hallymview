import React from 'react';
import { BookOpen, X } from 'lucide-react';

interface ClassroomGuideModalProps {
  onClose: () => void;
  onTryExample: (query: string) => void;
}

const EXAMPLES = [
  { code: '1210', explain: '1관(공학관 · 성호관) · 2층 · 10호' },
  { code: '8433', explain: '8관(생명과학관) · 4층 · 33호' },
  { code: '10305', explain: '10관(사회·경영1관 · 다산관) · 3층 · 05호' },
  { code: '13201', explain: '13관(사회·경영2관 · 담헌관) · 2층 · 01호' },
];

export const ClassroomGuideModal: React.FC<ClassroomGuideModalProps> = ({ onClose, onTryExample }) => {
  return (
    <div className="hv-modal-backdrop" onClick={onClose}>
      <div className="hv-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="hv-modal-head">
          <div className="hv-modal-title">
            <BookOpen size={18} />
            <span>한림대 강의실 번호 보는 법</span>
          </div>
          <button type="button" className="hv-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="hv-guide-formula">
          <span className="pill blue">건물 번호 (1~2자리)</span>
          <span>+</span>
          <span className="pill green">층수 (1자리)</span>
          <span>+</span>
          <span className="pill purple">호실 (2자리)</span>
        </div>

        <p className="hv-guide-desc">
          검색창에 강의실 숫자(예: <strong>1210</strong>)나 <strong>건물명 + 호실</strong>(예: <strong>공학관 210</strong>),
          초성(예: <strong>ㄱㅎㄱ</strong>)을 입력하면 해당 건물과 층수를 바로 안내해 드립니다.
        </p>

        <div className="hv-example-list">
          {EXAMPLES.map((ex) => (
            <button
              key={ex.code}
              type="button"
              className="hv-example-row"
              onClick={() => {
                onTryExample(ex.code);
                onClose();
              }}
            >
              <strong>{ex.code}호</strong>
              <span>{ex.explain}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
