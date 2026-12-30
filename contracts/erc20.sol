// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
contract ABCTOKEN is ERC20{
    constructor(uint256 InitialSupply) ERC20 ("ABCTOKEN", "ABC"){
        _mint(msg.sender, InitialSupply);
    }
}