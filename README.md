# Steward Membership & TerraPreta Token Overview

## Steward Membership — Joining the Private Membership Association (PMA)

Before anyone can hold tokens or participate in SoilDAO’s ecosystem, they must first become a **Steward**.  
This step is what makes everything *private* and compliant with the Trust’s structure.

### 1. The PMA Agreement  
Every participant signs a **Private Membership Agreement (PMA)**.  
By signing it, you agree that:
- You are joining a **private, member-only association**, not a public company or exchange.  
- All interactions (meetings, tokens, contributions) happen **privately within the PMA**.  
- The Stewards collectively support the purpose of the Soil Trust and its regenerative mission.

### 2. Becoming a Steward  
Once you sign the PMA, you “join” on-chain by minting your **Stewards NFT**.  
This NFT is *soulbound* — it cannot be sold or transferred.  
It serves as your digital membership card.

- When you **join**, a Steward NFT is created and permanently tied to your wallet.  
- When you **leave**, the NFT is burned and your membership ends.  
- Only wallets holding a Steward NFT are recognized as **active members**.

This membership gate is enforced automatically by the smart contract.

---

## TerraPreta — Representing Rights in the Soil Trust

Once you are an active Steward, you can receive or hold **TerraPreta (TP)**.  
These tokens represent your **beneficial interest** inside the **Soil Trust** — the legal entity that holds shared assets for the ecosystem.

### 1. What the BU Token Represents
- Each BU token corresponds to a **beneficial unit** of the Trust.  
- It is **not a public cryptocurrency**; it lives entirely inside the private PMA.  
- Trustees manage the Trust; BU holders are the **beneficiaries** who may receive future distributions or other benefits under trust law.  
- BU tokens are **non-voting** — they do not give ownership or managerial control.

### 2. How the System Enforces Privacy and Trust Rules
The token contract checks membership automatically:
- **Transfers are only allowed** between wallets that hold a valid Steward NFT.  
- If either the sender or receiver is not a current Steward, the transaction fails.  
- This guarantees that BU tokens never circulate outside the private association.

### 3. Issuance and Burning
- Trustees (or an authorized issuer) can **mint** new BU tokens to Stewards who make contributions, donations, or other qualifying inputs.  
- Tokens can be **burned** through the redemption or withdrawal process if a member leaves or redeems their beneficial interest.  
- Regular members cannot mint or destroy tokens themselves.

### 4. Additional Controls
To preserve trust integrity, the contract includes:
- **Pause**: administrators can halt all transfers in emergencies.  
- **Blocklist**: specific wallets can be restricted if needed.  
- **Agent approval mode**: certain transfers may require prior trustee approval.

### 5. Legal Framing
Because the BU token represents **beneficial units in a private trust**, it is treated as a **private property right**, not a tradable security.  
All circulation, redemption, and record-keeping happen **within the PMA**, not on public markets.

---

## Putting It Together

| Layer | Purpose | What the Contract Enforces |
|-------|----------|----------------------------|
| **Stewards NFT (ERC-721)** | Proves you are an active member of the PMA | One token per member, non-transferable (“soulbound”) |
| **TerraPreta (ERC-20)** | Represents your beneficial units (economic interest) in the Soil Trust | Transfers only between active Stewards; mint/burn under trustee control |

### Example Flow
1. You sign the PMA → you mint your **Steward NFT**.  
2. Trustees recognize your contribution and mint you **TerraPreta (TP)**.  
3. You can hold, receive, or send BUs only to other active Stewards.  
4. If you leave the PMA, your Steward NFT is burned and your wallet can no longer hold or move BU tokens.

---

## In Plain Terms

- The **Steward NFT** is your *membership badge*.  
- The **TerraPreta** is your *economic record* within the Trust.  
- Together they create a private, on-chain representation of **membership and stewardship** — a regenerative system rooted in **trust, not speculation**.