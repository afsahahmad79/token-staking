// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;
interface IERC20 {
    function transferFrom(address sender, address recipient, uint amount) external returns (bool);
    function transfer(address recipient, uint amount) external returns (bool);
}
contract XYZStaking {
    IERC20 public stakingToken;
    struct Stake{
        uint amount;
        uint timestamp;
    }
    mapping(address => Stake) public stakes;
    uint public constant MIN_STAKE_AMOUNT = 50 * 10**18; 
    uint public constant LOCK_DURATION = 1 hours; 
    constructor(address _stakingToken) {
        stakingToken = IERC20(_stakingToken);
    }
    function stake(uint _amount) external {
        require(_amount >= MIN_STAKE_AMOUNT, "minimum 50 tokens!");
        require(stakes[msg.sender].amount == 0);
        stakingToken.transferFrom(msg.sender, address(this), _amount);
        stakes[msg.sender] = Stake({
            amount: _amount,
            timestamp: block.timestamp
        });
    }
    function withdraw() external {
        Stake memory userStake = stakes[msg.sender];
        require(userStake.amount > 0);
        uint stakedAmount = userStake.amount;
        uint timeElapsed = block.timestamp - userStake.timestamp;
        delete stakes[msg.sender];
        if (timeElapsed >= LOCK_DURATION) {
            uint reward = (stakedAmount * 2) / 100;
            stakingToken.transfer(msg.sender, stakedAmount + reward);
        } else {
            uint penalty = (stakedAmount * 2) / 100;
            uint returnAmount = stakedAmount - penalty;
            stakingToken.transfer(msg.sender, returnAmount);
        }
    }
}