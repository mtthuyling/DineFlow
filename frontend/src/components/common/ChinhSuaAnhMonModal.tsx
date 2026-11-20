import React, { useState, useRef } from 'react';
import { MenuItem } from '../../types';
import { initialMenuItems } from '../../data/duLieuKhoiTao';
import { Camera, Upload, Link as LinkIcon, RotateCcw, Check, X, Image as ImageIcon } from 'lucide-react';

interface ChinhSuaAnhMonModalProps {
  item: MenuItem | null;
  onClose: () => void;
  onSaveImage: (itemId: string, newImageUrl: string) => void;
}

const PRESET_FOOD_IMAGES = [
  { label: 'Phở / Bún bò', url: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=800&q=80' },
  { label: 'Bít tết / Bò Wagyu', url: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=800&q=80' },
  { label: 'Hải sản / Cá hồi', url: 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=800&q=80' },
  { label: 'Salad / Khai vị', url: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=800&q=80' },
  { label: 'Gỏi cuốn / Món Việt', url: 'https://images.unsplash.com/photo-1534422298391-e4f8c172dddb?auto=format&fit=crop&w=800&q=80' },
  { label: 'Lẩu / Nướng BBQ', url: 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=800&q=80' },
  { label: 'Trà trái cây / Đồ uống', url: 'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=800&q=80' },
  { label: 'Bánh ngọt / Tráng miệng', url: 'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=800&q=80' },
];

/**
 * Nén ảnh upload từ máy người dùng qua thẻ Canvas để lưu mượt vào LocalStorage & đồng bộ Real-time
 */
export function compressImageFileToDataUrl(file: File, maxDim = 720, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => reject(new Error('Không thể đọc định dạng ảnh này.'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('Lỗi khi tải tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

export const ChinhSuaAnhMonModal: React.FC<ChinhSuaAnhMonModalProps> = ({
  item,
  onClose,
  onSaveImage,
}) => {
  const [imageUrl, setImageUrl] = useState<string>(item?.image || '');
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!item) return null;

  const originalItem = initialMenuItems.find(m => m.id === item.id);

  const handleFileSelect = async (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WEBP, GIF).');
      return;
    }
    setErrorMsg(null);
    setProcessing(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setImageUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể xử lý ảnh.');
    } finally {
      setProcessing(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    await handleFileSelect(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl.trim()) {
      setErrorMsg('Vui lòng chọn ảnh hoặc nhập đường dẫn ảnh.');
      return;
    }
    onSaveImage(item.id, imageUrl.trim());
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: '540px', width: '100%' }}
      >
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: '#FCF9EA',
                color: '#DB9558',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Camera size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.08rem', color: '#533416' }}>
                Chỉnh Sửa Ảnh Món Ăn Trực Tiếp
              </h3>
              <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {item.name}
              </p>
            </div>
          </div>
          <button onClick={onClose} style={{ padding: '4px' }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave}>
          <div className="modal-body" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Khung xem trước ảnh hiện tại & Kéo thả file */}
            <div
              onDragOver={e => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              style={{
                position: 'relative',
                height: '200px',
                borderRadius: '12px',
                overflow: 'hidden',
                border: isDragging ? '2.5px dashed #DB9558' : '1.5px solid var(--border-light)',
                background: '#FCF9EA',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={item.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  onError={() => setErrorMsg('Không tải được ảnh từ đường dẫn này. Hãy thử link khác hoặc tải ảnh từ máy.')}
                />
              ) : (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '20px' }}>
                  <ImageIcon size={36} style={{ margin: '0 auto 8px auto', opacity: 0.5 }} />
                  <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>Chưa có ảnh xem trước</div>
                </div>
              )}

              <div
                style={{
                  position: 'absolute',
                  bottom: '10px',
                  right: '10px',
                  display: 'flex',
                  gap: '8px',
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={e => handleFileSelect(e.target.files?.[0])}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-primary btn-sm"
                  style={{
                    boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                    borderRadius: 'var(--radius-full)',
                  }}
                >
                  <Upload size={14} />
                  <span>{processing ? 'Đang xử lý ảnh...' : 'Tải ảnh từ máy'}</span>
                </button>

                {originalItem && imageUrl !== originalItem.image && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageUrl(originalItem.image);
                      setErrorMsg(null);
                    }}
                    className="btn btn-secondary btn-sm"
                    style={{
                      boxShadow: '0 4px 12px rgba(0,0,0,0.18)',
                      borderRadius: 'var(--radius-full)',
                    }}
                    title="Khôi phục về ảnh mặc định ban đầu"
                  >
                    <RotateCcw size={14} />
                    <span>Ảnh gốc</span>
                  </button>
                )}
              </div>
            </div>

            {errorMsg && (
              <div
                style={{
                  padding: '8px 12px',
                  borderRadius: '8px',
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                }}
              >
                {errorMsg}
              </div>
            )}

            {/* Nhập Link URL trực tiếp */}
            <div>
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <LinkIcon size={14} color="var(--primary)" />
                <span>Hoặc dán đường dẫn ảnh (Link URL / Data URL):</span>
              </label>
              <input
                type="text"
                value={imageUrl}
                onChange={e => {
                  setImageUrl(e.target.value);
                  setErrorMsg(null);
                }}
                className="form-input"
                placeholder="https://images.unsplash.com/..."
              />
            </div>

            {/* Bộ sưu tập ảnh F&B mẫu chọn nhanh 1-click */}
            <div>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: '8px' }}>
                CHỌN NHANH TỪ THƯ VIỆN ẢNH MẪU F&B:
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, 1fr)',
                  gap: '8px',
                }}
              >
                {PRESET_FOOD_IMAGES.map((preset, idx) => {
                  const isSelected = imageUrl === preset.url;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.url);
                        setErrorMsg(null);
                      }}
                      style={{
                        position: 'relative',
                        height: '58px',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        border: isSelected ? '2.5px solid #DB9558' : '1px solid var(--border-light)',
                        padding: 0,
                        cursor: 'pointer',
                      }}
                      title={preset.label}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          inset: 'auto 0 0 0',
                          background: 'rgba(83, 52, 22, 0.72)',
                          color: '#ffffff',
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          padding: '2px 4px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Hủy
            </button>
            <button type="submit" disabled={processing} className="btn btn-primary">
              <Check size={16} />
              <span>Lưu ảnh món ăn</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

