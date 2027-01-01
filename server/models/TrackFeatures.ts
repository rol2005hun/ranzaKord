import mongoose, { Schema, type Document, type Model } from 'mongoose';

import type { SharedTrackFeatures } from '#shared/types/djFeatures.types';

export interface ITrackFeatures extends SharedTrackFeatures, Document {}

const trackFeaturesSchema = new Schema<ITrackFeatures>(
  {
    videoId: { type: String, required: true, unique: true },
    bpm: { type: Number, required: true },
    firstBeat: { type: Number, required: true },
    key: { type: String, default: '' },
    energy: { type: Number, required: true },
    drop: { type: Number, required: true }
  },
  { timestamps: true }
);

export const TrackFeaturesModel: Model<ITrackFeatures> =
  mongoose.models['TrackFeatures'] ??
  mongoose.model<ITrackFeatures>('TrackFeatures', trackFeaturesSchema);
