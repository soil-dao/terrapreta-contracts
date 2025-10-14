// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract StewardsStub is AccessControl {
    mapping(address => bool) public members;

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    function setMember(address a, bool v) external onlyRole(DEFAULT_ADMIN_ROLE) {
        members[a] = v;
    }

    function isSteward(address a) external view returns (bool) {
        return members[a];
    }
}
