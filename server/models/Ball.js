import mongoose from 'mongoose';

const wicketSubSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['bowled', 'caught', 'lbw', 'runout', 'stumped', 'hitwicket'],
      required: true,
    },
    dismissedPlayerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    dismissedPlayerName: { type: String, required: true, trim: true },
    fielderId: { type: mongoose.Schema.Types.ObjectId, default: null },
    fielderName: { type: String, default: null, trim: true },
  },
  { _id: false }
);

const ballSchema = new mongoose.Schema(
  {
    match: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      index: true,
    },
    innings: {
      type: Number,
      enum: [1, 2],
      required: true,
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
    over: {
      type: Number,
      required: true,
      min: 0,
    },
    ballInOver: {
      type: Number,
      required: true,
      min: 1,
    },
    battingTeamKey: {
      type: String,
      enum: ['A', 'B'],
      required: true,
    },
    bowlingTeamKey: {
      type: String,
      enum: ['A', 'B'],
      required: true,
    },
    strikerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    strikerName: { type: String, required: true, trim: true },
    nonStrikerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    nonStrikerName: { type: String, required: true, trim: true },
    bowlerId: { type: mongoose.Schema.Types.ObjectId, required: true },
    bowlerName: { type: String, required: true, trim: true },
    runsOffBat: { type: Number, required: true, min: 0, max: 6, default: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    extraRuns: { type: Number, required: true, min: 0, max: 7, default: 0 },
    isLegal: { type: Boolean, required: true },
    wicket: { type: wicketSubSchema, default: null },
    nextBatterId: { type: mongoose.Schema.Types.ObjectId, default: null },
    nextBowlerId: { type: mongoose.Schema.Types.ObjectId, default: null },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

ballSchema.index({ match: 1, sequence: 1 }, { unique: true });
ballSchema.index({ match: 1, innings: 1, sequence: 1 });

export default mongoose.model('Ball', ballSchema);
