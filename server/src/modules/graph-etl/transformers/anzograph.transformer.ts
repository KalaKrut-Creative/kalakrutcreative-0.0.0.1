// server/src/modules/graph-etl/transformers/anzograph.transformer.ts
import type { GraphETLData } from '../graph-etl.types';

/**
 * @function transform
 * @description Transforms extracted PostgreSQL data into a format suitable for AnzoGraph (RDF - Resource Description Framework).
 * This involves creating a series of triples (subject-predicate-object).
 * 
 * @param extractedData - The data extracted from Prisma.
 * @returns An array of RDF triples.
 */
export function transform(extractedData: GraphETLData) {
  const triples: Array<{ subject: string; predicate: string; object: string }> = [];

  // Define some base URIs for our ontology
  const baseUri = 'http://kalakrut.com/ontology#';

  // Transform Users and their relationships
  for (const user of extractedData.users) {
    const userUri = `${baseUri}user/${user.id}`;

    // Add user properties as triples
    triples.push({ subject: userUri, predicate: `${baseUri}type`, object: 'User' });
    triples.push({ subject: userUri, predicate: `${baseUri}hasRole`, object: user.role });
    if (user.name) {
      triples.push({ subject: userUri, predicate: `${baseUri}hasName`, object: `"${user.name}"` });
    }
    if (user.email) {
      triples.push({ subject: userUri, predicate: `${baseUri}hasEmail`, object: `"${user.email}"` });
    }

    // Transform relationships as triples
    if (user.gigsAsArtist && user.gigsAsArtist.length > 0) {
      for (const gig of user.gigsAsArtist) {
        const gigUri = `${baseUri}gig/${gig.id}`;
        triples.push({ subject: userUri, predicate: `${baseUri}performedIn`, object: gigUri });
      }
    }
    
    if (user.ownedNFTs && user.ownedNFTs.length > 0) {
        for (const nft of user.ownedNFTs) {
            const nftUri = `${baseUri}nft/${nft.id}`;
            triples.push({ subject: userUri, predicate: `${baseUri}owns`, object: nftUri });
        }
    }
  }

  // Transform Gigs and their properties
  for (const gig of extractedData.gigs) {
    const gigUri = `${baseUri}gig/${gig.id}`;
    triples.push({ subject: gigUri, predicate: `${baseUri}type`, object: 'Gig' });
    if (gig.title) {
      triples.push({ subject: gigUri, predicate: `${baseUri}hasTitle`, object: `"${gig.title}"` });
    }
  }
  
  // We would add more transformations here for Events, NFTs, etc.

  return { triples };
}
