import React, { useEffect, useState } from 'react';
import { Order } from '../../types';
import { formatSTT } from '../../utils/dinhDang';
import { X, Star, CheckCircle2 } from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';

interface DanhGiaDichVuModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: Order;
}

export const DanhGiaDichVuModal: React.FC<DanhGiaDichVuModalProps> = ({ isOpen, onClose, order }) => {
  const { addReview } = useRestaurant();
  const [overallRating, setOverallRating] = useState(5);
  const [foodRating, setFoodRating] = useState(5);
  const [serviceRating, setServiceRating] = useState(5);
  const [comment, setComment] = useState('');
  const [customerName, setCustomerName] = useState(order.customerName || 'Khách tại bàn');
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCustomerName(order.customerName || 'Khách tại bàn');
      setIsSuccess(false);
    }
  }, [isOpen, order.id, order.customerName]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    addReview({
      orderId: order.id,
      tableName: order.tableName,
      customerName,
      overallRating,
      foodRating,
      serviceRating,
      comment,
    });
    setIsSuccess(true);
    setTimeout(() => {
      setIsSuccess(false);
      onClose();
    }, 1800);
  };

  const renderStars = (rating: number, setRating: (r: number) => void) => {
    return (
      <div style={{ display: 'flex', gap: '6px' }}>
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            onClick={() => setRating(star)}
            style={{
              padding: '2px',
              color: star <= rating ? '#f59e0b' : '#cbd5e1',
              transition: 'transform 0.15s ease',
            }}
          >
            <Star size={24} fill={star <= rating ? '#f59e0b' : 'none'} />
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '480px' }}
      >
        <div className="modal-header">
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
              Đánh Giá Trải Nghiệm
            </h3>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
              Đơn {formatSTT(order.sequenceNumber)} • {order.tableName}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng cửa sổ đánh giá" style={{ padding: '8px' }}>
            <X size={18} />
          </button>
        </div>

        {isSuccess ? (
          <div style={{ padding: '40px 20px', textAlign: 'center' }}>
            <div
              style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                background: '#dcfce7',
                color: '#16a34a',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
              }}
            >
              <CheckCircle2 size={36} />
            </div>
            <h4 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#166534', marginBottom: '6px' }}>
              Cảm ơn bạn đã đóng góp ý kiến!
            </h4>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Đánh giá của bạn giúp nhà hàng liên tục hoàn thiện chất lượng món ăn và dịch vụ.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="modal-body" style={{ padding: '20px' }}>
              {/* Tên khách */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                  Họ tên của bạn:
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value.slice(0, 80))}
                  className="form-input"
                  style={{ fontSize: '0.85rem' }}
                />
              </div>

              {/* Đánh giá tổng quan */}
              <div style={{ marginBottom: '16px', background: '#FCF9EA', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid #A8BBA3' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#DB9558', marginBottom: '6px' }}>
                  ĐÁNH GIÁ TỔNG QUAN ({overallRating} sao)
                </div>
                {renderStars(overallRating, setOverallRating)}
              </div>

              {/* Đánh giá chi tiết */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Hương vị món ăn:</div>
                  {renderStars(foodRating, setFoodRating)}
                </div>
                <div>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '4px' }}>Thái độ phục vụ:</div>
                  {renderStars(serviceRating, setServiceRating)}
                </div>
              </div>

              {/* Nhận xét văn bản */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, display: 'block', marginBottom: '4px' }}>
                  Cảm nghĩ hoặc góp ý cho nhà hàng:
                </label>
                <textarea
                  rows={3}
                  maxLength={400}
                  value={comment}
                  onChange={(e) => setComment(e.target.value.slice(0, 400))}
                  placeholder="Món ăn rất vừa vị, lên món nhanh, không gian sạch sẽ..."
                  className="form-textarea"
                  style={{ fontSize: '0.85rem' }}
                  required
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" onClick={onClose} className="btn btn-secondary">
                Bỏ qua
              </button>
              <button type="submit" className="btn btn-primary" style={{ padding: '10px 24px' }}>
                Gửi đánh giá
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
