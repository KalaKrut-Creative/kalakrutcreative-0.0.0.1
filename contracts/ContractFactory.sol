// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface IFactoryBoundDeployer {
    function factory() external view returns (address);
}

interface IKalaKrutTokenDeployer {
    function deploy(address initialAdmin, address initialTreasury) external returns (address);
}

interface ITimelockDeployer {
    function deploy(
        uint256 minDelay,
        address[] calldata proposers,
        address[] calldata executors,
        address initialAdmin
    ) external returns (address);
}

interface IGovernorDeployer {
    function deploy(address token, address timelock) external returns (address);
}

interface ITreasuryDeployer {
    function deploy(address payable initialOwner) external returns (address);
}

interface INFTDeployer {
    function deploy(string calldata name, string calldata symbol, address initialOwner)
        external
        returns (address);
}

interface IEventTicketDeployer {
    function deploy(string calldata uri, address initialOwner) external returns (address);
}

interface IFractionalizerDeployer {
    function deploy(
        address initialOwner,
        string calldata name,
        string calldata symbol,
        address nftAddress,
        uint256 tokenId,
        uint256 totalSupply
    ) external returns (address);
}

interface IEscrowDeployer {
    function deploy(address payer, address payable beneficiary, address initialOwner)
        external
        returns (address);
}

interface IServiceAgreementDeployer {
    function deploy(
        address provider,
        address client,
        address arbiter,
        string calldata terms
    ) external payable returns (address);
}

contract ContractFactory is AccessControl, ReentrancyGuard {
    uint256 public constant MIN_TIMELOCK_DELAY = 1 days;

    struct Deployers {
        address token;
        address timelock;
        address governor;
        address treasury;
        address nft;
        address eventTicket;
        address fractionalizer;
        address escrow;
        address serviceAgreement;
    }

    Deployers public deployers;
    bool public deployersConfigured;

    event ContractCreated(
        address indexed contractAddress,
        address indexed creator,
        string contractType,
        uint256 timestamp
    );

    constructor(address initialAdmin) {
        require(initialAdmin != address(0), "Factory admin is zero");
        _grantRole(DEFAULT_ADMIN_ROLE, initialAdmin);
    }

    function configureDeployers(Deployers calldata configured) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(!deployersConfigured, "Deployers already configured");
        address[9] memory deployerAddresses = [
            configured.token,
            configured.timelock,
            configured.governor,
            configured.treasury,
            configured.nft,
            configured.eventTicket,
            configured.fractionalizer,
            configured.escrow,
            configured.serviceAgreement
        ];
        for (uint256 i; i < deployerAddresses.length; ++i) {
            require(deployerAddresses[i].code.length > 0, "Invalid deployer contract");
            require(
                IFactoryBoundDeployer(deployerAddresses[i]).factory() == address(this),
                "Deployer is bound to another factory"
            );
        }
        deployers = configured;
        deployersConfigured = true;
    }

    function createKalaKrutNFT(
        string calldata name,
        string calldata symbol,
        address initialOwner
    ) external nonReentrant returns (address) {
        _requireConfigured();
        address created = INFTDeployer(deployers.nft).deploy(name, symbol, initialOwner);
        return _record(created, "KalaKrutNFT");
    }

    function createEventTicket(
        string calldata uri,
        address initialOwner
    ) external nonReentrant returns (address) {
        _requireConfigured();
        address created = IEventTicketDeployer(deployers.eventTicket).deploy(uri, initialOwner);
        return _record(created, "EventTicket");
    }

    function createFractionalizer(
        string calldata name,
        string calldata symbol,
        address nftAddress,
        uint256 tokenId,
        uint256 totalSupply
    ) external nonReentrant returns (address) {
        _requireConfigured();
        address created = IFractionalizerDeployer(deployers.fractionalizer).deploy(
            msg.sender,
            name,
            symbol,
            nftAddress,
            tokenId,
            totalSupply
        );
        return _record(created, "Fractionalizer");
    }

    function createEscrow(
        address payable beneficiary
    ) external nonReentrant returns (address) {
        _requireConfigured();
        address created = IEscrowDeployer(deployers.escrow).deploy(
            msg.sender,
            beneficiary,
            msg.sender
        );
        return _record(created, "Escrow");
    }

    function createServiceAgreement(
        address provider,
        address arbiter,
        string calldata terms
    ) external payable nonReentrant returns (address) {
        _requireConfigured();
        address created = IServiceAgreementDeployer(deployers.serviceAgreement).deploy{
            value: msg.value
        }(provider, msg.sender, arbiter, terms);
        return _record(created, "ServiceAgreement");
    }

    function createKalaKrutToken(
        address initialAdmin,
        address initialTreasury
    ) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant returns (address) {
        _requireConfigured();
        address created = IKalaKrutTokenDeployer(deployers.token).deploy(
            initialAdmin,
            initialTreasury
        );
        return _record(created, "KalaKrutToken");
    }

    function createTimelockController(
        uint256 minDelay,
        address[] calldata proposers,
        address[] calldata executors,
        address initialAdmin
    ) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant returns (address) {
        _requireConfigured();
        require(minDelay >= MIN_TIMELOCK_DELAY, "Timelock delay is too short");
        address created = ITimelockDeployer(deployers.timelock).deploy(
            minDelay,
            proposers,
            executors,
            initialAdmin
        );
        return _record(created, "TimelockController");
    }

    function createGovernor(
        address token,
        address timelock
    ) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant returns (address) {
        _requireConfigured();
        address created = IGovernorDeployer(deployers.governor).deploy(token, timelock);
        return _record(created, "KalaKrutGovernor");
    }

    function createTreasury(
        address payable initialOwner
    ) external onlyRole(DEFAULT_ADMIN_ROLE) nonReentrant returns (address) {
        _requireConfigured();
        address created = ITreasuryDeployer(deployers.treasury).deploy(initialOwner);
        return _record(created, "Treasury");
    }

    function _requireConfigured() private view {
        require(deployersConfigured, "Factory deployers are not configured");
    }

    function _record(
        address contractAddress,
        string memory contractType
    ) private returns (address) {
        require(contractAddress != address(0), "Deployer returned zero address");
        emit ContractCreated(contractAddress, msg.sender, contractType, block.timestamp);
        return contractAddress;
    }
}
