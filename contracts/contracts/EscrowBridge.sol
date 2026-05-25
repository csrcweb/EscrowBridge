// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract EscrowBridge {
    enum Status { Locked, Released, Disputed, Refunded }
    struct Escrow {
        address buyer;
        address seller;
        string description;
        uint256 amount;
        Status status;
        uint256 createdAt;
    }

    Escrow[] public escrows;
    mapping(address => uint256[]) private myEscrows;

    function lock(address seller, string calldata description) external payable returns (uint256) {
        require(msg.value > 0, "Amount required");
        require(seller != msg.sender, "Can't escrow yourself");
        uint256 id = escrows.length;
        escrows.push(Escrow(msg.sender, seller, description, msg.value, Status.Locked, block.timestamp));
        myEscrows[msg.sender].push(id);
        myEscrows[seller].push(id);
        return id;
    }

    function release(uint256 id) external {
        Escrow storage e = escrows[id];
        require(e.buyer == msg.sender, "Not buyer");
        require(e.status == Status.Locked, "Not locked");
        e.status = Status.Released;
        payable(e.seller).transfer(e.amount);
    }

    function refund(uint256 id) external {
        Escrow storage e = escrows[id];
        require(e.seller == msg.sender, "Not seller");
        require(e.status == Status.Locked, "Not locked");
        e.status = Status.Refunded;
        payable(e.buyer).transfer(e.amount);
    }

    function dispute(uint256 id) external {
        Escrow storage e = escrows[id];
        require(e.buyer == msg.sender || e.seller == msg.sender, "Not participant");
        require(e.status == Status.Locked, "Not locked");
        e.status = Status.Disputed;
    }

    function getEscrow(uint256 id) external view returns (Escrow memory) { return escrows[id]; }
    function getMyEscrows() external view returns (uint256[] memory) { return myEscrows[msg.sender]; }
    function totalEscrows() external view returns (uint256) { return escrows.length; }
}
