import React, { useState } from 'react';
import { CheckCircle2, MessageSquarePlus, Send, X } from 'lucide-react';
import { submitInquiry } from '../api/inquiries';
import { CampusPlace, MapVersionId } from '../types/campus';

interface InquiryModalProps {
  places: CampusPlace[];
  initialPlace: CampusPlace | null;
  initialRoomNum?: string;
  mapVersion: MapVersionId;
  onClose: () => void;
  onSubmitted: () => void;
}

const CATEGORIES = [
  '강의실 위치/번호 오류',
  '강의실·연구실 명칭 변경',
  '건물 핀 좌표 오류',
  '신규 건물·편의시설 추가 요청',
  '기타 문의 및 건의',
];

export const InquiryModal: React.FC<InquiryModalProps> = ({
  places,
  initialPlace,
  initialRoomNum = '',
  mapVersion,
  onClose,
  onSubmitted,
}) => {
  const [buildingId, setBuildingId] = useState<string>(initialPlace ? String(initialPlace.buildingId ?? initialPlace.id) : '');
  const [classroomNum, setClassroomNum] = useState(initialRoomNum);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedObj = places.find((p) => String(p.buildingId ?? p.id) === buildingId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 3) {
      setError('어떤 부분이 잘못되었는지 3자 이상 적어 주세요.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitInquiry({
        buildingId: selectedObj?.buildingId ?? (buildingId || undefined),
        buildingName: selectedObj?.name || '전체 캠퍼스 / 기타',
        classroomNum: classroomNum.trim() || undefined,
        mapVersion,
        category,
        message: message.trim(),
        contact: contact.trim() || undefined,
      });
      setDone(true);
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : '문의 전송에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="hv-modal-backdrop" onClick={onClose}>
      <div className="hv-modal-card hv-inquiry-modal" onClick={(e) => e.stopPropagation()}>
        <div className="hv-modal-head">
          <div className="hv-modal-title">
            <MessageSquarePlus size={18} style={{ color: '#03c75a' }} />
            <span>정보 오류 제보 · 문의하기</span>
          </div>
          <button type="button" className="hv-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {done ? (
          <div className="hv-inquiry-done">
            <CheckCircle2 size={42} color="#03c75a" />
            <h3>문의가 관리자에게 전달되었습니다!</h3>
            <p>확인 후 최신 지도(`v2`)에 빠르게 반영하겠습니다.</p>
            <button type="button" className="hv-btn-naver" onClick={onClose} style={{ width: '100%' }}>
              확인
            </button>
          </div>
        ) : (
          <form className="hv-key-form" onSubmit={handleSubmit}>
            <div className="hv-form-two">
              <div>
                <label>대상 건물</label>
                <select
                  className="hv-select"
                  value={buildingId}
                  onChange={(e) => setBuildingId(e.target.value)}
                >
                  <option value="">전체 캠퍼스 / 선택 안 함</option>
                  {places.map((p) => (
                    <option key={p.id} value={String(p.buildingId ?? p.id)}>
                      {p.buildingNo ? `[${p.buildingNo}관] ` : ''}
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>강의실 호실 (선택)</label>
                <input
                  type="text"
                  placeholder="예: 1210, A1308"
                  value={classroomNum}
                  onChange={(e) => setClassroomNum(e.target.value)}
                />
              </div>
            </div>

            <div className="hv-form-two">
              <div>
                <label>문의 유형</label>
                <select
                  className="hv-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label>현재 지도 버전</label>
                <input type="text" value={mapVersion.toUpperCase()} disabled />
              </div>
            </div>

            <div>
              <label>상세 내용 (필수)</label>
              <textarea
                className="hv-textarea"
                rows={4}
                placeholder="예: 공학관 1213호가 현재 AI 캡스톤실로 이름이 변경되었습니다."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </div>

            <div>
              <label>연락처 또는 닉네임 (선택)</label>
              <input
                type="text"
                placeholder="답변이 필요하면 이메일이나 닉네임을 남겨주세요"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>

            {error && <div className="hv-error-box">{error}</div>}

            <button type="submit" className="hv-btn-naver" disabled={submitting} style={{ width: '100%' }}>
              <Send size={15} />
              {submitting ? '전송 중...' : '관리자에게 문의 보내기'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
