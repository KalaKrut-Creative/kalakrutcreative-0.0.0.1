// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Fractionalizer is ERC20, Ownable, ReentrancyGuard {
    IERC721 public immutable nft;
    uint256 public immutable tokenId;
    bool public isDeposited;

    constructor(
        address initialOwner,
        string memory name,
        string memory symbol,
        address _nftAddress,
        uint256 _tokenId,
        uint256 _fractions
    ) ERC20(name, symbol) Ownable(initialOwner) {
        require(_nftAddress != address(0), "NFT address is zero");
        require(_fractions > 0, "Fractions must be greater than zero");
        nft = IERC721(_nftAddress);
        tokenId = _tokenId;
        _mint(initialOwner, _fractions);
    }

    function depositNFT() public onlyOwner nonReentrant {
        require(!isDeposited, "NFT already deposited");
        require(nft.ownerOf(tokenId) == msg.sender, "Only NFT owner can deposit");
        nft.transferFrom(msg.sender, address(this), tokenId);
        require(nft.ownerOf(tokenId) == address(this), "NFT custody was not transferred");
        isDeposited = true;
    }

    function withdrawNFT() public nonReentrant {
        require(isDeposited, "NFT not deposited");
        uint256 totalFractions = totalSupply();
        require(totalFractions > 0 && balanceOf(msg.sender) == totalFractions, "Caller must own all fractions");
        _burn(msg.sender, totalFractions);
        isDeposited = false;
        nft.transferFrom(address(this), msg.sender, tokenId);
        require(nft.ownerOf(tokenId) == msg.sender, "NFT custody was not returned");
    }

    function _update(address from, address to, uint256 value) internal override {
        require(isDeposited || from == address(0), "NFT collateral not deposited");
        super._update(from, to, value);
    }
}
