import { ethers } from 'hardhat';
async function main(){
 const [deployer]=await ethers.getSigners();
 const safe=process.env.SAFE_TREASURY_ADDRESS;
 if(!deployer) throw new Error('Missing Sepolia deployer; configure DEPLOYER_PRIVATE_KEY.');
 if(!safe||!ethers.isAddress(safe)) throw new Error('Set SAFE_TREASURY_ADDRESS to the verified RKWO 2-of-3 Safe on Sepolia.');
 console.log('Deploying transparency registry with Safe owner:',safe);
 const Factory=await ethers.getContractFactory('RKWOTransparencyRegistry');
 const contract=await Factory.deploy(safe);
 await contract.waitForDeployment();
 console.log('Deployer:',deployer.address);
 console.log('RKWOTransparencyRegistry:',await contract.getAddress());
 console.log('Owner (must be the RKWO Safe):',await contract.owner());
}
main().catch(e=>{console.error(e);process.exitCode=1;});
