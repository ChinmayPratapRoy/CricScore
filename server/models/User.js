import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['batter', 'bowler', 'all-rounder', 'wicketkeeper'],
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
  },
  { timestamps: true }
);

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    battingStyle: this.battingStyle,
    bowlingArm: this.bowlingArm,
    bowlingStyle: this.bowlingStyle,
    createdAt: this.createdAt,
  };
};

export default mongoose.model('User', userSchema);
