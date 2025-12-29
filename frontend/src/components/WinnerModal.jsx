import React from 'react';
import './WinnerModal.css';

const WinnerModal = ({ isOpen, winner, auction, onClose, isCurrentUserWinner }) => {
    if (!isOpen || !auction) return null;

    const formatAddress = (address) => {
        return `${address.substring(0, 6)}...${address.substring(38)}`;
    };

    const formatAmount = (amount) => {
        return parseFloat(amount).toFixed(4);
    };

    return (
        <div className="winner-modal-overlay" onClick={onClose}>
            <div className="winner-modal" onClick={(e) => e.stopPropagation()}>
                <div className="winner-modal-header">
                    <h2 className="winner-title">
                        {isCurrentUserWinner ? '🎉 Congratulations! You Won! 🎉' : '🏆 Auction Winner 🏆'}
                    </h2>
                    <button className="close-button" onClick={onClose}>
                        ×
                    </button>
                </div>

                <div className="winner-modal-body">
                    <div className="winner-info">
                        <div className="winner-avatar">
                            {isCurrentUserWinner ? '👑' : '🏆'}
                        </div>
                        
                        <div className="winner-details">
                            <h3 className="winner-name">
                                {isCurrentUserWinner ? 'You are the winner!' : `Winner: ${formatAddress(winner)}`}
                            </h3>
                            
                            <div className="auction-item-info">
                                <h4>{auction.itemName}</h4>
                                <p className="item-description">{auction.itemDescription}</p>
                            </div>
                            
                            <div className="winning-details">
                                <div className="detail-row">
                                    <span className="detail-label">Winning Bid:</span>
                                    <span className="detail-value highlight">{formatAmount(auction.highestBid)} ETH</span>
                                </div>
                                
                                <div className="detail-row">
                                    <span className="detail-label">Reserve Price:</span>
                                    <span className="detail-value">{formatAmount(auction.reservePrice)} ETH</span>
                                </div>
                                
                                <div className="detail-row">
                                    <span className="detail-label">Auction Ended:</span>
                                    <span className="detail-value">
                                        {new Date(auction.endTime * 1000).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {isCurrentUserWinner && (
                        <div className="winner-actions">
                            <div className="action-card">
                                <h4>Next Steps:</h4>
                                <ul>
                                    <li>✅ Your bid has been processed</li>
                                    <li>💰 Funds have been transferred to the seller</li>
                                    <li>📦 Contact the seller for item delivery</li>
                                    <li>⭐ Leave a review after receiving your item</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* Show commission and withdraw info if available */}
                    {auction?.commissionAmount && auction.commissionAmount !== "0" && (
                        <div className="commission-info">
                            <p><strong>Commission:</strong> {auction.commissionAmount} ETH</p>
                        </div>
                    )}

                    {auction?.pendingWithdrawal && parseFloat(auction.pendingWithdrawal) > 0 && (
                        <div className="winner-withdraw">
                            <p>You have {auction.pendingWithdrawal} ETH available to withdraw.</p>
                            {/* onWithdraw would be passed by parent if needed; fallback to onClose */}
                            <button className="withdraw-button" onClick={() => {
                                if (typeof auction.onWithdraw === 'function') {
                                    auction.onWithdraw();
                                } else {
                                    onClose();
                                }
                            }}>Withdraw</button>
                        </div>
                    )}

                    <div className="celebration-animation">
                        <div className="confetti">
                            {[...Array(20)].map((_, i) => (
                                <div key={i} className={`confetti-piece confetti-${i % 4}`}></div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="winner-modal-footer">
                    <button className="primary-button" onClick={onClose}>
                        {isCurrentUserWinner ? 'Continue Shopping' : 'Close'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default WinnerModal;
