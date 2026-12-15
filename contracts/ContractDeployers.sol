// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Escrow} from "./Escrow.sol";
import {EventTicket} from "./EventTicket.sol";
import {Fractionalizer} from "./Fractionalizer.sol";
import {KalaKrutGovernor} from "./KalaKrutGovernor.sol";
import {KalaKrutNFT} from "./KalaKrutNFT.sol";
import {KalaKrutTimelock} from "./KalaKrutTimelock.sol";
import {KalaKrutToken} from "./KalaKrutToken.sol";
import {ServiceAgreement} from "./ServiceAgreement.sol";
import {Treasury} from "./Treasury.sol";
import {TimelockController} from "@openzeppelin/contracts/governance/TimelockController.sol";
import {IVotes} from "@openzeppelin/contracts/governance/utils/IVotes.sol";

abstract contract FactoryBoundDeployer {
    address public immutable factory;

    modifier onlyFactory() {
        require(msg.sender == factory, "Only configured factory");
        _;
    }

    constructor(address factoryAddress) {
        require(factoryAddress != address(0), "Factory is zero");
        factory = factoryAddress;
    }
}

contract KalaKrutTokenDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        address initialAdmin,
        address initialTreasury
    ) external onlyFactory returns (address) {
        return address(new KalaKrutToken(initialAdmin, initialTreasury));
    }
}

contract KalaKrutTimelockDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        uint256 minDelay,
        address[] calldata proposers,
        address[] calldata executors,
        address initialAdmin
    ) external onlyFactory returns (address) {
        return address(new KalaKrutTimelock(minDelay, proposers, executors, initialAdmin));
    }
}

contract KalaKrutGovernorDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(address token, address timelock) external onlyFactory returns (address) {
        return address(
            new KalaKrutGovernor(
                IVotes(token),
                TimelockController(payable(timelock))
            )
        );
    }
}

contract TreasuryDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(address payable initialOwner) external onlyFactory returns (address) {
        return address(new Treasury(initialOwner));
    }
}

contract KalaKrutNFTDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        string calldata name,
        string calldata symbol,
        address initialOwner
    ) external onlyFactory returns (address) {
        return address(new KalaKrutNFT(initialOwner, name, symbol));
    }
}

contract EventTicketDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(string calldata uri, address initialOwner) external onlyFactory returns (address) {
        return address(new EventTicket(initialOwner, uri));
    }
}

contract FractionalizerDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        address initialOwner,
        string calldata name,
        string calldata symbol,
        address nftAddress,
        uint256 tokenId,
        uint256 totalSupply
    ) external onlyFactory returns (address) {
        return address(
            new Fractionalizer(
                initialOwner,
                name,
                symbol,
                nftAddress,
                tokenId,
                totalSupply
            )
        );
    }
}

contract EscrowDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        address payer,
        address payable beneficiary,
        address initialOwner
    ) external onlyFactory returns (address) {
        return address(new Escrow(payer, beneficiary, initialOwner));
    }
}

contract ServiceAgreementDeployer is FactoryBoundDeployer {
    constructor(address factoryAddress) FactoryBoundDeployer(factoryAddress) {}

    function deploy(
        address provider,
        address client,
        address arbiter,
        string calldata terms
    ) external payable onlyFactory returns (address) {
        return address(
            new ServiceAgreement{value: msg.value}(provider, client, arbiter, terms)
        );
    }
}
