import './AIDriverMatching.css';

import {
  BrainCircuit,
  Route,
  Clock3,
  TrendingUp,
  ShieldCheck
} from 'lucide-react';

const features = [
  {
    icon: Route,
    title: 'Intelligent Driver Matching',
    description:
      'Planned matching based on driver location, availability and ride requirements.'
  },
  {
    icon: Clock3,
    title: 'ETA-Based Selection',
    description:
      'Planned selection of drivers using estimated pickup times.'
  },
  {
    icon: TrendingUp,
    title: 'Demand Prediction',
    description:
      'Future analysis of demand patterns to improve driver distribution.'
  },
  {
    icon: ShieldCheck,
    title: 'Eligibility Checks',
    description:
      'Planned integration with driver verification, safety and availability checks.'
  }
];

export default function AIDriverMatching() {
  return (
    <div className="yr-ai-matching-page">
      <div className="yr-ai-matching-header">
        <div className="yr-ai-matching-icon">
          <BrainCircuit size={30} />
        </div>

        <div>
          <h1>AI Driver Matching</h1>
          <p>
            Intelligent ride allocation and driver recommendations
          </p>
        </div>

        <span className="yr-ai-coming-badge">
          Coming Soon
        </span>
      </div>

      <div className="yr-ai-matching-intro">
        <h2>Smarter Driver Allocation Is Coming</h2>
        <p>
          This module is planned for a future release.
          AI-powered driver matching is not currently active.
        </p>
      </div>

      <h3 className="yr-ai-section-title">
        Planned Features
      </h3>

      <div className="yr-ai-feature-grid">
        {features.map((feature) => {
          const Icon = feature.icon;

          return (
            <div
              className="yr-ai-feature-card"
              key={feature.title}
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
          Current dispatch functionality remains available
          separately. This page does not perform live AI
          predictions, automated recommendations or driver assignments.
        </p>
      </div>
    </div>
  );
}
