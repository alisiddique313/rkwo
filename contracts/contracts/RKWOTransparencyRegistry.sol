// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

/// @notice Anchors hashes of off-chain RKWO records. Never pass personal data.
/// @dev This registry does not custody funds or process donations.
contract RKWOTransparencyRegistry is Ownable, Pausable {
    enum RecordType { DonationBatch, CampaignAllocation, ExpenseAuditBatch, AdminActivityBatch }
    struct Commitment { bytes32 recordHash; RecordType recordType; uint64 batchId; uint64 anchoredAt; }
    mapping(address => bool) public authorizedAnchors;
    mapping(bytes32 => bool) public usedHashes;
    Commitment[] private commitments;

    event AnchorAuthorizationChanged(address indexed account, bool authorized);
    event CommitmentAnchored(uint256 indexed index, bytes32 indexed recordHash, RecordType recordType, uint64 batchId, uint64 anchoredAt, address indexed anchor);

    constructor(address initialOwner) Ownable(initialOwner) { require(initialOwner != address(0), "zero owner"); }
    modifier onlyAnchor() { require(msg.sender == owner() || authorizedAnchors[msg.sender], "not authorized anchor"); _; }

    function setAnchor(address account, bool authorized) external onlyOwner {
        require(account != address(0), "zero account"); authorizedAnchors[account] = authorized;
        emit AnchorAuthorizationChanged(account, authorized);
    }
    function anchor(bytes32 recordHash, RecordType recordType, uint64 batchId) external onlyAnchor whenNotPaused {
        require(recordHash != bytes32(0), "empty hash");
        require(!usedHashes[recordHash], "hash already anchored");
        usedHashes[recordHash] = true;
        uint64 timestamp = uint64(block.timestamp);
        commitments.push(Commitment(recordHash, recordType, batchId, timestamp));
        emit CommitmentAnchored(commitments.length - 1, recordHash, recordType, batchId, timestamp, msg.sender);
    }
    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }
    function commitmentCount() external view returns (uint256) { return commitments.length; }
    function getCommitment(uint256 index) external view returns (Commitment memory) { require(index < commitments.length, "index out of range"); return commitments[index]; }
}
