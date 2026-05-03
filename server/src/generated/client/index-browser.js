
Object.defineProperty(exports, "__esModule", { value: true });

const {
  Decimal,
  objectEnumValues,
  makeStrictEnum,
  Public,
  getRuntime,
  skip
} = require('./runtime/index-browser.js')


const Prisma = {}

exports.Prisma = Prisma
exports.$Enums = {}

/**
 * Prisma Client JS version: 5.22.0
 * Query Engine version: 605197351a3c8bdd595af2d2a9bc3025bca48ea2
 */
Prisma.prismaVersion = {
  client: "5.22.0",
  engine: "605197351a3c8bdd595af2d2a9bc3025bca48ea2"
}

Prisma.PrismaClientKnownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientKnownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)};
Prisma.PrismaClientUnknownRequestError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientUnknownRequestError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientRustPanicError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientRustPanicError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientInitializationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientInitializationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.PrismaClientValidationError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`PrismaClientValidationError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.NotFoundError = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`NotFoundError is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.Decimal = Decimal

/**
 * Re-export of sql-template-tag
 */
Prisma.sql = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`sqltag is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.empty = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`empty is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.join = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`join is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.raw = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`raw is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.validator = Public.validator

/**
* Extensions
*/
Prisma.getExtensionContext = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.getExtensionContext is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}
Prisma.defineExtension = () => {
  const runtimeName = getRuntime().prettyName;
  throw new Error(`Extensions.defineExtension is unable to run in this browser environment, or has been bundled for the browser (running in ${runtimeName}).
In case this error is unexpected for you, please report it in https://pris.ly/prisma-prisma-bug-report`,
)}

/**
 * Shorthand utilities for JSON filtering
 */
Prisma.DbNull = objectEnumValues.instances.DbNull
Prisma.JsonNull = objectEnumValues.instances.JsonNull
Prisma.AnyNull = objectEnumValues.instances.AnyNull

Prisma.NullTypes = {
  DbNull: objectEnumValues.classes.DbNull,
  JsonNull: objectEnumValues.classes.JsonNull,
  AnyNull: objectEnumValues.classes.AnyNull
}



/**
 * Enums
 */

exports.Prisma.TransactionIsolationLevel = makeStrictEnum({
  ReadUncommitted: 'ReadUncommitted',
  ReadCommitted: 'ReadCommitted',
  RepeatableRead: 'RepeatableRead',
  Serializable: 'Serializable'
});

exports.Prisma.AccountScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  type: 'type',
  provider: 'provider',
  providerAccountId: 'providerAccountId',
  refresh_token: 'refresh_token',
  access_token: 'access_token',
  expires_at: 'expires_at',
  token_type: 'token_type',
  scope: 'scope',
  id_token: 'id_token',
  session_state: 'session_state'
};

exports.Prisma.SessionScalarFieldEnum = {
  id: 'id',
  sessionToken: 'sessionToken',
  userId: 'userId',
  expires: 'expires'
};

exports.Prisma.UserScalarFieldEnum = {
  id: 'id',
  name: 'name',
  email: 'email',
  emailVerified: 'emailVerified',
  password: 'password',
  status: 'status',
  avatar: 'avatar',
  role: 'role',
  walletAddress: 'walletAddress',
  location: 'location',
  website: 'website',
  tags: 'tags',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.VerificationTokenScalarFieldEnum = {
  identifier: 'identifier',
  token: 'token',
  expires: 'expires'
};

exports.Prisma.PasswordResetTokenScalarFieldEnum = {
  identifier: 'identifier',
  token: 'token',
  expires: 'expires'
};

exports.Prisma.HumanResourcesScalarFieldEnum = {
  id: 'id',
  name: 'name',
  role: 'role',
  department: 'department',
  designation: 'designation',
  avatar: 'avatar',
  email: 'email',
  status: 'status',
  joinDate: 'joinDate',
  salary: 'salary',
  currency: 'currency',
  taxDeductions: 'taxDeductions',
  overtimePaid: 'overtimePaid',
  normalHours: 'normalHours',
  hoursWorked: 'hoursWorked',
  overtimeHours: 'overtimeHours',
  leavesAccrued: 'leavesAccrued',
  leavesUsed: 'leavesUsed',
  duties: 'duties',
  monthlyTasks: 'monthlyTasks',
  lastActive: 'lastActive',
  tasksAssigned: 'tasksAssigned',
  userId: 'userId'
};

exports.Prisma.OnboardingRequestScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  status: 'status',
  submittedAt: 'submittedAt',
  reviewedAt: 'reviewedAt',
  reviewNotes: 'reviewNotes'
};

exports.Prisma.ArtistProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  artistName: 'artistName',
  genre: 'genre',
  bio: 'bio',
  techRiderUrl: 'techRiderUrl',
  portfolioUrl: 'portfolioUrl',
  musicBrainzId: 'musicBrainzId'
};

exports.Prisma.VenueProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  venueName: 'venueName',
  companyName: 'companyName',
  companyRegistrationDetails: 'companyRegistrationDetails',
  location: 'location',
  bookingEmail: 'bookingEmail',
  address: 'address',
  capacity: 'capacity',
  amenities: 'amenities'
};

exports.Prisma.SponsorProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  sponsorName: 'sponsorName',
  companyName: 'companyName',
  companyRegistrationDetails: 'companyRegistrationDetails',
  sponsorType: 'sponsorType',
  website: 'website',
  focusAreas: 'focusAreas',
  sponsorshipTier: 'sponsorshipTier'
};

exports.Prisma.OrganizerProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  organizerName: 'organizerName',
  organization: 'organization',
  companyName: 'companyName',
  companyRegistrationDetails: 'companyRegistrationDetails',
  pastEvents: 'pastEvents'
};

exports.Prisma.ServiceProviderProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  serviceProviderName: 'serviceProviderName',
  companyName: 'companyName',
  companyRegistrationDetails: 'companyRegistrationDetails',
  serviceType: 'serviceType',
  rate: 'rate',
  availability: 'availability'
};

exports.Prisma.RevellerProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  interests: 'interests'
};

exports.Prisma.DaoMemberProfileScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  votingPower: 'votingPower',
  joinedAt: 'joinedAt'
};

exports.Prisma.GigScalarFieldEnum = {
  id: 'id',
  title: 'title',
  description: 'description',
  date: 'date',
  status: 'status',
  artistId: 'artistId',
  venueId: 'venueId'
};

exports.Prisma.ContractScalarFieldEnum = {
  id: 'id',
  title: 'title',
  terms: 'terms',
  status: 'status',
  gigId: 'gigId',
  initiatorId: 'initiatorId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.DAOProposalScalarFieldEnum = {
  id: 'id',
  title: 'title',
  description: 'description',
  status: 'status',
  proposerId: 'proposerId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.CollabProposalScalarFieldEnum = {
  id: 'id',
  eventName: 'eventName',
  artistId: 'artistId',
  artistName: 'artistName',
  status: 'status',
  budget: 'budget',
  currency: 'currency',
  sentDate: 'sentDate',
  paymentType: 'paymentType',
  milestones: 'milestones',
  contractContent: 'contractContent',
  isUrgent: 'isUrgent',
  receiverNote: 'receiverNote',
  proposerId: 'proposerId',
  escrowId: 'escrowId'
};

exports.Prisma.VoteScalarFieldEnum = {
  id: 'id',
  proposalId: 'proposalId',
  voterId: 'voterId',
  choice: 'choice',
  votingPower: 'votingPower',
  createdAt: 'createdAt'
};

exports.Prisma.EventScalarFieldEnum = {
  id: 'id',
  name: 'name',
  gigId: 'gigId',
  contractAddress: 'contractAddress'
};

exports.Prisma.EventTicketScalarFieldEnum = {
  id: 'id',
  eventId: 'eventId',
  ownerId: 'ownerId',
  tokenId: 'tokenId',
  contractAddress: 'contractAddress'
};

exports.Prisma.NFTScalarFieldEnum = {
  id: 'id',
  ownerId: 'ownerId',
  tokenId: 'tokenId',
  contractAddress: 'contractAddress',
  metadataUrl: 'metadataUrl'
};

exports.Prisma.FractionalizeScalarFieldEnum = {
  id: 'id',
  nftId: 'nftId',
  tokenAddress: 'tokenAddress',
  totalSupply: 'totalSupply'
};

exports.Prisma.FractionalTokenOwnerScalarFieldEnum = {
  id: 'id',
  fractionalizeId: 'fractionalizeId',
  ownerId: 'ownerId',
  balance: 'balance'
};

exports.Prisma.EscrowContractScalarFieldEnum = {
  id: 'id',
  contractId: 'contractId',
  escrowAddress: 'escrowAddress',
  status: 'status',
  amount: 'amount'
};

exports.Prisma.LeadScalarFieldEnum = {
  id: 'id',
  userId: 'userId',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.FiatTransactionScalarFieldEnum = {
  id: 'id',
  amount: 'amount',
  currency: 'currency',
  status: 'status',
  description: 'description',
  type: 'type',
  referenceId: 'referenceId',
  notes: 'notes',
  userId: 'userId',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.JoinRequestScalarFieldEnum = {
  id: 'id',
  email: 'email',
  name: 'name',
  location: 'location',
  walletAddress: 'walletAddress',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  role: 'role',
  formData: 'formData'
};

exports.Prisma.LogScalarFieldEnum = {
  id: 'id',
  timestamp: 'timestamp',
  level: 'level',
  category: 'category',
  message: 'message',
  details: 'details'
};

exports.Prisma.UrgentBookingScalarFieldEnum = {
  id: 'id',
  artistName: 'artistName',
  eventType: 'eventType',
  eventDate: 'eventDate',
  venue: 'venue',
  budget: 'budget',
  message: 'message',
  createdAt: 'createdAt',
  userId: 'userId'
};

exports.Prisma.MarketplaceItemScalarFieldEnum = {
  id: 'id',
  title: 'title',
  description: 'description',
  price: 'price',
  currency: 'currency',
  type: 'type',
  image: 'image',
  status: 'status',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  sellerId: 'sellerId'
};

exports.Prisma.ForumThreadScalarFieldEnum = {
  id: 'id',
  title: 'title',
  category: 'category',
  content: 'content',
  replies: 'replies',
  views: 'views',
  isPinned: 'isPinned',
  lastActive: 'lastActive',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  authorId: 'authorId'
};

exports.Prisma.EmailTemplateScalarFieldEnum = {
  id: 'id',
  name: 'name',
  type: 'type',
  subject: 'subject',
  body: 'body',
  createdAt: 'createdAt',
  updatedAt: 'updatedAt'
};

exports.Prisma.EmailLogScalarFieldEnum = {
  id: 'id',
  recipient: 'recipient',
  subject: 'subject',
  status: 'status',
  sentAt: 'sentAt',
  error: 'error'
};

exports.Prisma.SortOrder = {
  asc: 'asc',
  desc: 'desc'
};

exports.Prisma.NullableJsonNullValueInput = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull
};

exports.Prisma.QueryMode = {
  default: 'default',
  insensitive: 'insensitive'
};

exports.Prisma.NullsOrder = {
  first: 'first',
  last: 'last'
};

exports.Prisma.JsonNullValueFilter = {
  DbNull: Prisma.DbNull,
  JsonNull: Prisma.JsonNull,
  AnyNull: Prisma.AnyNull
};
exports.UserStatus = exports.$Enums.UserStatus = {
  PENDING_PASSWORD_SETUP: 'PENDING_PASSWORD_SETUP',
  ACTIVE: 'ACTIVE',
  INACTIVE: 'INACTIVE'
};

exports.UserRole = exports.$Enums.UserRole = {
  ARTIST: 'ARTIST',
  VENUE: 'VENUE',
  SERVICE_PROVIDER: 'SERVICE_PROVIDER',
  ORGANIZER: 'ORGANIZER',
  SPONSOR: 'SPONSOR',
  REVELLER: 'REVELLER',
  ADMIN: 'ADMIN',
  DAO_GOVERNOR: 'DAO_GOVERNOR',
  DAO_MEMBER: 'DAO_MEMBER',
  SYSTEM_ADMIN_LIVE: 'SYSTEM_ADMIN_LIVE'
};

exports.HRStatus = exports.$Enums.HRStatus = {
  ACTIVE: 'ACTIVE',
  ON_LEAVE: 'ON_LEAVE',
  INACTIVE: 'INACTIVE'
};

exports.OnboardingStatus = exports.$Enums.OnboardingStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED'
};

exports.ContractStatus = exports.$Enums.ContractStatus = {
  PENDING: 'PENDING',
  SIGNED: 'SIGNED',
  ACTIVE: 'ACTIVE',
  FULFILLED: 'FULFILLED',
  DISPUTED: 'DISPUTED',
  CANCELED: 'CANCELED'
};

exports.ProposalStatus = exports.$Enums.ProposalStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  PASSED: 'PASSED',
  FAILED: 'FAILED',
  EXECUTED: 'EXECUTED'
};

exports.EscrowStatus = exports.$Enums.EscrowStatus = {
  CREATED: 'CREATED',
  FUNDED: 'FUNDED',
  RELEASED: 'RELEASED',
  REFUNDED: 'REFUNDED',
  DISPUTED: 'DISPUTED'
};

exports.TransactionType = exports.$Enums.TransactionType = {
  INCOME: 'INCOME',
  EXPENSE: 'EXPENSE'
};

exports.LogLevel = exports.$Enums.LogLevel = {
  INFO: 'INFO',
  WARN: 'WARN',
  ERROR: 'ERROR'
};

exports.LogCategory = exports.$Enums.LogCategory = {
  SYSTEM: 'SYSTEM',
  USER_ACTION: 'USER_ACTION',
  TRANSACTION: 'TRANSACTION',
  ERROR: 'ERROR'
};

exports.EmailStatus = exports.$Enums.EmailStatus = {
  SENT: 'SENT',
  FAILED: 'FAILED',
  PENDING: 'PENDING'
};

exports.Prisma.ModelName = {
  Account: 'Account',
  Session: 'Session',
  User: 'User',
  VerificationToken: 'VerificationToken',
  PasswordResetToken: 'PasswordResetToken',
  HumanResources: 'HumanResources',
  OnboardingRequest: 'OnboardingRequest',
  ArtistProfile: 'ArtistProfile',
  VenueProfile: 'VenueProfile',
  SponsorProfile: 'SponsorProfile',
  OrganizerProfile: 'OrganizerProfile',
  ServiceProviderProfile: 'ServiceProviderProfile',
  RevellerProfile: 'RevellerProfile',
  DaoMemberProfile: 'DaoMemberProfile',
  Gig: 'Gig',
  Contract: 'Contract',
  DAOProposal: 'DAOProposal',
  CollabProposal: 'CollabProposal',
  Vote: 'Vote',
  Event: 'Event',
  EventTicket: 'EventTicket',
  NFT: 'NFT',
  Fractionalize: 'Fractionalize',
  FractionalTokenOwner: 'FractionalTokenOwner',
  EscrowContract: 'EscrowContract',
  Lead: 'Lead',
  FiatTransaction: 'FiatTransaction',
  JoinRequest: 'JoinRequest',
  Log: 'Log',
  UrgentBooking: 'UrgentBooking',
  MarketplaceItem: 'MarketplaceItem',
  ForumThread: 'ForumThread',
  EmailTemplate: 'EmailTemplate',
  EmailLog: 'EmailLog'
};

/**
 * This is a stub Prisma Client that will error at runtime if called.
 */
class PrismaClient {
  constructor() {
    return new Proxy(this, {
      get(target, prop) {
        let message
        const runtime = getRuntime()
        if (runtime.isEdge) {
          message = `PrismaClient is not configured to run in ${runtime.prettyName}. In order to run Prisma Client on edge runtime, either:
- Use Prisma Accelerate: https://pris.ly/d/accelerate
- Use Driver Adapters: https://pris.ly/d/driver-adapters
`;
        } else {
          message = 'PrismaClient is unable to run in this browser environment, or has been bundled for the browser (running in `' + runtime.prettyName + '`).'
        }
        
        message += `
If this is unexpected, please open an issue: https://pris.ly/prisma-prisma-bug-report`

        throw new Error(message)
      }
    })
  }
}

exports.PrismaClient = PrismaClient

Object.assign(exports, Prisma)
