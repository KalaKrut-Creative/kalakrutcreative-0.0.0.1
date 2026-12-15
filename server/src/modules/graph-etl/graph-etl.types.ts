export interface GraphETLData {
  users: Array<{
    id: string;
    role: string;
    name: string | null;
    email: string | null;
    walletAddress: string | null;
    createdAt: Date;
    gigsAsArtist: Array<{ id: string }>;
    ownedNFTs: Array<{ id: string }>;
  }>;
  gigs: Array<{
    id: string;
    title: string | null;
    date: Date;
    status: string;
  }>;
  events: unknown[];
}
