import { AbiCoder, keccak256, toUtf8Bytes } from 'ethers';
/** Hash canonical JSON only after removing personal data and adding a random salt. */
export function hashCommitment(canonicalRecord:string, salt:string):string {
 if(!salt || salt.length<32) throw new Error('Use a cryptographically random salt of at least 32 characters');
 return keccak256(AbiCoder.defaultAbiCoder().encode(['bytes32','bytes32'],[keccak256(toUtf8Bytes(canonicalRecord)),keccak256(toUtf8Bytes(salt))]));
}
export type CommitmentType='DONATION_BATCH'|'CAMPAIGN_ALLOCATION'|'EXPENSE_AUDIT_BATCH'|'ADMIN_ACTIVITY_BATCH';
export const commitmentTypes:CommitmentType[]=['DONATION_BATCH','CAMPAIGN_ALLOCATION','EXPENSE_AUDIT_BATCH','ADMIN_ACTIVITY_BATCH'];
