import mongoose from 'mongoose';

const playerSubSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 25,
    },
    joinedViaLink: {
      type: Boolean,
      default: false,
    },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'all-rounder'],
      default: 'all-rounder',
    },
    battingStyle: {
      type: String,
      enum: ['right-hand', 'left-hand'],
      default: 'right-hand',
    },
    bowlingArm: {
      type: String,
      enum: ['right-arm', 'left-arm'],
      default: 'right-arm',
    },
    bowlingStyle: {
      type: String,
      enum: ['fast', 'medium', 'off-spin', 'leg-spin', 'orthodox', 'chinaman', 'none'],
      default: 'medium',
    },
    linkedUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { _id: true }
);

const inningsConfigSubSchema = new mongoose.Schema(
  {
    strikerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    nonStrikerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    bowlerId: { type: mongoose.Schema.Types.ObjectId, default: null },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 6,
      maxlength: 6,
    },
    scorerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['setup', 'live', 'completed'],
      default: 'setup',
      index: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    settings: {
      teamAName: { type: String, required: true, trim: true, minlength: 1, maxlength: 32 },
      teamBName: { type: String, required: true, trim: true, minlength: 1, maxlength: 32 },
      oversPerInnings: { type: Number, required: true, min: 1, max: 50 },
      playersPerTeam: { type: Number, required: true, min: 2, max: 11 },
      maxOversPerBowler: { type: Number, required: true, min: 1, max: 50 },
    },
    teams: {
      A: { type: [playerSubSchema], default: [] },
      B: { type: [playerSubSchema], default: [] },
    },
    toss: {
      calledByTeam: { type: String, enum: ['A', 'B', null], default: null },
      call: { type: String, enum: ['heads', 'tails', null], default: null },
      result: { type: String, enum: ['heads', 'tails', null], default: null },
      winnerTeam: { type: String, enum: ['A', 'B', null], default: null },
      decision: { type: String, enum: ['bat', 'bowl', null], default: null },
      completedAt: { type: Date, default: null },
    },
    inningsConfig: {
      type: [inningsConfigSubSchema],
      default: () => [],
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Match', matchSchema);
