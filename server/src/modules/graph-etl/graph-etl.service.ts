// server/src/modules/graph-etl/graph-etl.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as Neo4jTransformer from './transformers/neo4j.transformer';
import * as AnzoGraphTransformer from './transformers/anzograph.transformer';
import type { GraphETLData } from './graph-etl.types';

type GraphETLResult =
  | ReturnType<typeof Neo4jTransformer.transform>
  | ReturnType<typeof AnzoGraphTransformer.transform>;

/**
 * @class GraphETLService
 * @description Service responsible for Extracting data from the primary PostgreSQL DB,
 * Transforming it into graph-centric formats (for Neo4j, AnzoGraph, etc.),
 * and providing the data for Loading into the respective graph databases.
 */
@Injectable()
export class GraphETLService {
  private readonly logger = new Logger(GraphETLService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Orchestrates the full ETL process for a specific graph target.
   * @param target - The target graph database ('neo4j' or 'anzograph').
   */
  async runETL(target: 'neo4j' | 'anzograph'): Promise<GraphETLResult> {
    this.logger.log(`Starting ETL process for target: ${target}`);

    // Step 1: Extract data from PostgreSQL via Prisma
    const extractedData = await this.extractData();

    // Step 2: Transform the data based on the target
    let transformedData: GraphETLResult;
    if (target === 'neo4j') {
      transformedData = Neo4jTransformer.transform(extractedData);
    } else if (target === 'anzograph') {
      transformedData = AnzoGraphTransformer.transform(extractedData);
    } else {
      throw new Error('Invalid ETL target specified');
    }

    this.logger.log(`ETL process for ${target} completed successfully.`);

    // In a real scenario, this would likely be a file path or a stream
    // to the transformed data, ready for the 'Load' step.
    return transformedData;
  }

  /**
   * Extracts the relevant entities and relationships from the PostgreSQL database.
   * This method defines the subgraph of our application data that we want to analyze.
   */
  private async extractData(): Promise<GraphETLData> {
    this.logger.log('Extracting data from PostgreSQL...');

    // Example: Extract Users, their Roles, and the Gigs they are associated with.
    // This can be expanded to include all relevant entities for the knowledge graph.
    const users = await this.prisma.user.findMany({
      include: {
        artistProfile: true,
        venueProfile: true,
        gigsAsArtist: true,
        gigsAsVenue: true,
        proposals: true,
        ownedNFTs: true,
      },
    });

    const gigs = await this.prisma.gig.findMany();
    const events = await this.prisma.event.findMany();

    // We return a structured object that transformers can work with.
    return {
      users,
      gigs,
      events,
    };
  }
}
