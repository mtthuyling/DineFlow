import React, { useState, useEffect, useCallback } from 'react';
import { Branch } from '../../types';
import {
  BranchWithDistance,
  GeoCoords,
  formatDistanceKm,
  sortBranchesByDistance,
} from '../../utils/viTriChiNhanh';
import { MapPin, Navigation, Clock, Phone, CheckCircle, X, LocateFixed, ExternalLink, AlertCircle } from 'lucide-react';

interface GoiYChiNhanhGanNhatModalProps {
  isOpen: boolean;
  onClose: () => void;
  branches: Branch[];
  activeBranchId: string;
  onSelectBranch: (branchId: string) => void;
  autoRequestOnOpen?: boolean;
}

export const GoiYChiNhanhGanNhatModal: React.FC<GoiYChiNhanhGanNhatModalProps> = ({
  isOpen,
  onClose,
  branches,
  activeBranchId,
  onSelectBranch,
  autoRequestOnOpen = false,
}) => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [rankedBranches, setRankedBranches] = useState<BranchWithDistance[]>([]);

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStatus('error');
      setErrorMessage('Thiết bị hoặc trình duyệt hiện tại không hỗ trợ định vị GPS.');
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    navigator.geolocation.getCurrentPosition(
      position => {
        const coords: GeoCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setUserCoords(coords);
        setRankedBranches(sortBranchesByDistance(branches, coords));
        setStatus('success');
      },
      err => {
        setStatus('error');
        if (err.code === err.PERMISSION_DENIED) {
          setErrorMessage(
            'Bạn chưa cấp quyền truy cập vị trí. Hãy bật quyền Vị trí (Location) cho trình duyệt / ứng dụng DineFlow trong Cài đặt rồi bấm Thử lại.'
          );
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setErrorMessage('Không thể xác định tín hiệu GPS hiện tại. Hãy kiểm tra kết nối mạng hoặc bật GPS trên điện thoại.');
        } else {
          setErrorMessage('Quá thời gian lấy vị trí. Vui lòng thử lại nhé!');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  }, [branches]);

  useEffect(() => {
    if (isOpen && autoRequestOnOpen && status === 'idle') {
      requestLocation();
    }
  }, [isOpen, autoRequestOnOpen, status, requestLocation]);

  // Cập nhật lại thứ tự nếu danh sách chi nhánh thay đổi khi đã có tọa độ
  useEffect(() => {
    if (userCoords) {
      setRankedBranches(sortBranchesByDistance(branches, userCoords));
    }
  }, [branches, userCoords]);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '520px' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: '#FCF9EA',
                border: '1px solid #A8BBA3',
                color: '#DB9558',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Navigation size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800, color: '#533416' }}>
                Gợi Ý Chi Nhánh Gần Bạn Nhất
              </h3>
              <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Sử dụng vị trí hiện tại để tính khoảng cách tới các cơ sở DineFlow
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} style={{ padding: '6px' }}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: '18px 20px' }}>
          {status === 'idle' && (
            <div
              style={{
                textAlign: 'center',
                padding: '22px 16px',
                borderRadius: '16px',
                background: '#FCF9EA',
                border: '1px solid #A8BBA3',
              }}
            >
              <LocateFixed size={40} color="#DB9558" style={{ margin: '0 auto 12px auto' }} />
              <h4 style={{ fontSize: '1rem', fontWeight: 800, color: '#533416', marginBottom: '6px' }}>
                Cho phép DineFlow truy cập vị trí của bạn?
              </h4>
              <p style={{ fontSize: '0.82rem', color: '#7b5b3c', lineHeight: 1.5, marginBottom: '16px' }}>
                Chúng tôi chỉ dùng vị trí hiện tại để tìm chi nhánh gần nhất, tính khoảng cách và gợi ý đường đi nhanh nhất. Không lưu trữ vị trí cá nhân của bạn.
              </p>
              <button
                type="button"
                onClick={requestLocation}
                className="btn btn-primary"
                style={{ borderRadius: '999px', padding: '10px 22px' }}
              >
                <LocateFixed size={16} />
                <span>Cho phép & Tìm chi nhánh gần nhất</span>
              </button>
            </div>
          )}

          {status === 'loading' && (
            <div style={{ textAlign: 'center', padding: '32px 16px' }}>
              <LocateFixed size={36} color="#DB9558" className="pulse-animation" style={{ margin: '0 auto 12px auto' }} />
              <div style={{ fontWeight: 800, fontSize: '0.96rem', color: '#533416' }}>
                Đang xác định vị trí của bạn...
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Vui lòng bấm <strong>Cho phép (Allow)</strong> trên hộp thoại yêu cầu vị trí của thiết bị.
              </p>
            </div>
          )}

          {status === 'error' && (
            <div
              style={{
                padding: '16px',
                borderRadius: '14px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                marginBottom: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <AlertCircle size={18} color="#dc2626" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div style={{ fontSize: '0.82rem', color: '#991b1b', lineHeight: 1.5 }}>
                  {errorMessage}
                </div>
              </div>
              <div style={{ marginTop: '12px', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={requestLocation}
                  className="btn btn-primary btn-sm"
                  style={{ borderRadius: '999px' }}
                >
                  <LocateFixed size={14} /> Thử lấy lại vị trí
                </button>
              </div>
            </div>
          )}

          {status === 'success' && rankedBranches.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  fontSize: '0.78rem',
                  color: '#4d603d',
                  background: '#FCF9EA',
                  border: '1px solid #A8BBA3',
                  borderRadius: '10px',
                  padding: '8px 12px',
                }}
              >
                <span>📍 Đã xác định vị trí và sắp xếp từ gần đến xa</span>
                <button
                  type="button"
                  onClick={requestLocation}
                  style={{ color: '#DB9558', fontWeight: 700, fontSize: '0.76rem' }}
                >
                  Định vị lại
                </button>
              </div>

              {rankedBranches.map(({ branch, coords, distanceKm }, index) => {
                const isNearest = index === 0;
                const isCurrent = branch.id === activeBranchId;
                const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${coords.latitude},${coords.longitude}`;

                return (
                  <div
                    key={branch.id}
                    style={{
                      padding: '14px',
                      borderRadius: '14px',
                      border: isNearest ? '2px solid #DB9558' : '1px solid var(--border-light)',
                      background: isNearest ? '#FCF9EA' : '#ffffff',
                      boxShadow: isNearest ? '0 4px 14px rgba(219, 149, 88, 0.16)' : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.94rem', color: '#533416' }}>{branch.name}</strong>
                          {isNearest && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: '#DB9558',
                                color: '#ffffff',
                              }}
                            >
                              Gần bạn nhất
                            </span>
                          )}
                          {isCurrent && (
                            <span
                              style={{
                                fontSize: '0.68rem',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '999px',
                                background: '#97A87A',
                                color: '#ffffff',
                              }}
                            >
                              Đang chọn
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#7b5b3c', marginTop: '4px', display: 'flex', alignItems: 'flex-start', gap: '4px' }}>
                          <MapPin size={13} color="#DB9558" style={{ flexShrink: 0, marginTop: '2px' }} />
                          <span>{branch.address}</span>
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={12} /> {branch.openHours}
                          </span>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Phone size={12} /> {branch.phone}
                          </span>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: '4px 10px',
                          borderRadius: '999px',
                          background: '#ffffff',
                          border: '1px solid #A8BBA3',
                          fontWeight: 800,
                          fontSize: '0.8rem',
                          color: '#533416',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {formatDistanceKm(distanceKm)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBranch(branch.id);
                          onClose();
                        }}
                        className={isCurrent ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
                        style={{ borderRadius: '999px', flex: '1 1 130px' }}
                      >
                        <CheckCircle size={14} />
                        <span>{isCurrent ? 'Đang ở chi nhánh này' : 'Chọn chi nhánh này'}</span>
                      </button>

                      <a
                        href={mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ borderRadius: '999px', flex: '0 1 auto' }}
                      >
                        <ExternalLink size={13} />
                        <span>Chỉ đường</span>
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Danh sách cơ sở mặc định khi lỗi định vị để khách vẫn chọn tay được */}
          {status === 'error' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#533416' }}>
                Hoặc chọn thủ công chi nhánh bạn muốn:
              </div>
              {branches.map(branch => (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => {
                    onSelectBranch(branch.id);
                    onClose();
                  }}
                  style={{
                    textAlign: 'left',
                    padding: '10px 12px',
                    borderRadius: '12px',
                    border: branch.id === activeBranchId ? '1.5px solid #DB9558' : '1px solid var(--border-light)',
                    background: branch.id === activeBranchId ? '#FCF9EA' : '#ffffff',
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.86rem', color: '#533416' }}>{branch.name}</div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{branch.address}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

