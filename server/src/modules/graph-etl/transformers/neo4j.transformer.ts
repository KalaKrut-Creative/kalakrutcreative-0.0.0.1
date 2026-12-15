// server/src/modules/graph-etl/transformers/neo4j.transformer.ts
import type { GraphETLData } from '../graph-etl.types';

/**
 * @function transform
 * @description Transforms extracted PostgreSQL data into a format suitable for Neo4j (LPG - Labeled Property Graph).
 * This typically involves creating nodes and relationships (edges).
 * 
 * @param extractedData - The data extracted from Prisma.
 * @returns An object containing arrays of nodes and relationships.
 */
export function transform(extractedData: GraphETLData) {
  const nodes: Array<{
    id: string;
    labels: string[];
    properties: Record<string, unknown>;
  }> = [];
  const relationships: Array<{ sourceId: string; targetId: string; type: string }> = [];

  // Transform Users into Nodes
  for (const user of extractedData.users) {
    nodes.push({
      id: user.id,
      labels: ['User', user.role],
      properties: {
        name: user.name,
        email: user.email,
        walletAddress: user.walletAddress,
        createdAt: user.createdAt,
      },
    });

    // If user is an artist in a gig, create a relationship
    if (user.gigsAsArtist && user.gigsAsArtist.length > 0) {
      for (const gig of user.gigsAsArtist) {
        relationships.push({
          sourceId: user.id,
          targetId: gig.id,
          type: 'PERFORMED_IN',
        });
      }
    }
    
    // If user owns NFTs, create a relationship
    if (user.ownedNFTs && user.ownedNFTs.length > 0) {
      for (const nft of user.ownedNFTs) {
        relationships.push({
          sourceId: user.id,
          targetId: nft.id, // Assuming NFT nodes will be created
          type: 'OWNS',
        });
      }
    }
  }

  // Transform Gigs into Nodes
  for (const gig of extractedData.gigs) {
    nodes.push({
      id: gig.id,
      labels: ['Gig'],
      properties: {
        title: gig.title,
        date: gig.date,
        status: gig.status,
      },
    });
  }
  
  // We would add more transformations here for Events, NFTs, etc.

  return { nodes, relationships };
}
