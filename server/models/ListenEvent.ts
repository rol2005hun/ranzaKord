import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type ListenSource = 'playlist' | 'radio' | 'search' | 'album' | 'artist' | 'direct';

export type ListenMode = 'normal' | 'minimalist' | 'musicvideo' | 'karaoke' | 'lyrics';

export type ListenDevice = 'desktop' | 'mobile' | 'web';

export interface IListenEvent extends Document {
  userId: string;
  trackId: string;
  artist: string;
  year: number;
  month: number;
  dayOfWeek: number;
  hour: number;
  dateKey: string;
  listeningSeconds: number;
  durationSeconds: number;
  counted: boolean;
  skipped: boolean;
  source: ListenSource;
  mode: ListenMode;
  device: ListenDevice;
  effects: string[];
  createdAt: Date;
  updatedAt: Date;
}

const listenEventSchema = new Schema<IListenEvent>(
  {
    userId: { type: String, required: true, index: true },
    trackId: { type: String, required: true, index: true },
    artist: { type: String, default: '' },
    year: { type: Number, required: true, index: true },
    month: { type: Number, required: true },
    dayOfWeek: { type: Number, required: true },
    hour: { type: Number, required: true },
    dateKey: { type: String, required: true },
    listeningSeconds: { type: Number, required: true, default: 0 },
    durationSeconds: { type: Number, required: true, default: 0 },
    counted: { type: Boolean, required: true, default: false },
    skipped: { type: Boolean, required: true, default: false },
    source: {
      type: String,
      enum: ['playlist', 'radio', 'search', 'album', 'artist', 'direct'],
      default: 'direct'
    },
    mode: {
      type: String,
      enum: ['normal', 'minimalist', 'musicvideo', 'karaoke', 'lyrics'],
      default: 'normal'
    },
    device: {
      type: String,
      enum: ['desktop', 'mobile', 'web'],
      default: 'web'
    },
    effects: { type: [String], default: [] }
  },
  { timestamps: true }
);

listenEventSchema.index({ userId: 1, year: 1, createdAt: 1 });
listenEventSchema.index({ userId: 1, year: 1, dateKey: 1 });

export const ListenEventModel: Model<IListenEvent> =
  mongoose.models['ListenEvent'] ?? mongoose.model<IListenEvent>('ListenEvent', listenEventSchema);
