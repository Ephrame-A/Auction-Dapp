// Minimal tests for Auction.sol: bid, endAuction, withdraw
const { expect } = require('chai');
const { ethers } = require('hardhat');

describe('Auction (minimal)', function () {
    let Auction, auction;
    let beneficiary, bidder1, bidder2;

    beforeEach(async function () {
        Auction = await ethers.getContractFactory('Auction');
        [beneficiary, bidder1, bidder2] = await ethers.getSigners();

        auction = await Auction.deploy(
            beneficiary.address,
            'Test Item',
            'desc',
            60, // duration seconds
            ethers.parseEther('0.01'), // min increment
            ethers.parseEther('0.1'), // reserve price
            ethers.ZeroAddress,
            0
        );
        await auction.waitForDeployment();
    });

    it('accepts a bid >= reserve and updates highestBid/highestBidder', async function () {
        const bid = ethers.parseEther('0.2');
        await expect(auction.connect(bidder1).bid({ value: bid })).to.emit(auction, 'BidPlaced');

        const info = await auction.getAuctionInfo();
        expect(info.highestBid || info[2]).to.equal(bid);
        expect(info.highestBidder || info[1]).to.equal(bidder1.address);
    });

    it('rejects bids below reserve', async function () {
        const low = ethers.parseEther('0.05');
        await expect(auction.connect(bidder2).bid({ value: low })).to.be.revertedWithCustomError(auction, 'BidBelowReserve');
    });

    it('lets beneficiary end auction and allows outbid withdrawal', async function () {
        const bid1 = ethers.parseEther('0.2');
        const bid2 = ethers.parseEther('0.3');

        await auction.connect(bidder1).bid({ value: bid1 });
        await auction.connect(bidder2).bid({ value: bid2 });

        // End auction as beneficiary
        await expect(auction.connect(beneficiary).endAuction()).to.emit(auction, 'AuctionEnded');

        // bidder1 should have pendingReturns
        expect(await auction.pendingReturns(bidder1.address)).to.equal(bid1);

        await expect(auction.connect(bidder1).withdraw()).to.emit(auction, 'FundsWithdrawn');
        expect(await auction.pendingReturns(bidder1.address)).to.equal(0);
    });
});