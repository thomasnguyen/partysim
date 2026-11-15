# Requirements: the picture is the shopping list

## Requirement 1: A shop line points into the house

**User Story:** As a host, I want a shop line to show its matching toys in the picture so I understand what I am buying.

### Acceptance Criteria

1. WHEN the host points at a shop line, THE SYSTEM SHALL record that line's product id as the highlighted product.
2. WHEN a placed pumpkin, candle, or ghost maps to the highlighted product, THE SYSTEM SHALL lift it and show its gold highlight.
3. WHEN the pointer leaves a shop line, THE SYSTEM SHALL clear the product highlight.

## Requirement 2: A placed toy points into the shop

**User Story:** As a host, I want a placed toy to take me to its shop line so I can read its price and retailer link.

### Acceptance Criteria

1. WHEN the host clicks a placed toy with a catalog mapping, THE SYSTEM SHALL open the shop sheet and record that product as focused.
2. WHEN the focused product's line is mounted in the open sheet, THE SYSTEM SHALL scroll that line into view and clear the one-shot focus.

## Requirement 3: The highlight respects the scene rules

**User Story:** As a host who reduces motion, I want the connection to remain visible without a lift.

### Acceptance Criteria

1. WHILE reduced motion is active, THE SYSTEM SHALL keep the highlight visible and SHALL not lift the toy.
2. WHILE a placed toy updates in a frame, THE SYSTEM SHALL update its transform without a React state update or a per-toy light.
