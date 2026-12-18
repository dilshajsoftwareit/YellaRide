import './DemandRadar.css';

import {
  Radar,
  BrainCircuit,
  TrendingUp,
  MapPin,
  Clock3
} from 'lucide-react';

const plannedFeatures = [
  {
    icon: TrendingUp,
    title: 'AI Demand Prediction',
    description:
      'Predict future ride requests using historical booking patterns.'
  },
  {
    icon: MapPin,
    title: 'Demand Hotspot Detection',
    description:
      'Identify areas where passenger demand may increase.'
  },
  {
    icon: Clock3,
    title: 'Peak Hour Forecasting',
    description:
      'Estimate high-demand periods to support fleet planning.'
  },
  {
    icon: BrainCircuit,
    title: 'Smart Driver Recommendations',
    description:
      'Recommend driver distribution based on predicted demand.'
  }
];

export default function DemandRadar() {
  return (
    <div className="yr-ai-matching-page">
      <div className="yr-ai-matching-header">
        <div className="yr-ai-matching-icon">
          <Radar size={30} />
        </div>

        <div>
          <h1>Demand Radar</h1>
          <p>AI-based demand forecasting and hotspot analysis</p>
        </div>

        <span className="yr-ai-coming-badge">
          Coming Soon
        </span>
      </div>

      <div className="yr-ai-matching-intro">
        <h2>AI Demand Intelligence Is Coming</h2>
        <p>
          This module is planned for a future release.
          AI demand forecasting and prediction are not currently active.
        </p>
      </div>

      <h3 className="yr-ai-section-title">
        Planned Features
      </h3>

      <div className="yr-ai-feature-grid">
        {plannedFeatures.map(feature => {
          const Icon = feature.icon;

          return (
            <div
              key={feature.title}
              className="yr-ai-feature-card"
            >
              <div className="yr-ai-feature-icon">
                <Icon size={22} />
              </div>

              <h4>{feature.title}</h4>
              <p>{feature.description}</p>
            </div>
          );
        })}
      </div>

      <div className="yr-ai-matching-footer">
        <strong>Development Status: Planned</strong>
        <p>
          Future AI integration will support demand prediction,
          hotspot detection and driver distribution recommendations.
          No live AI predictions are currently generated.
        </p>
      </div>
    </div>
  );
}
