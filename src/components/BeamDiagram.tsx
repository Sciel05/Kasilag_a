import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Line, Polygon, Text as Label } from 'react-native-svg';
import { colors, typography } from '../theme';

interface BeamDiagramProps {
  distance: number;
  load: number;
  reactions?: boolean;
  showAy?: boolean;
  showBy?: boolean;
  showAx?: boolean;
  width?: string | number;
  height?: number;
}

export const BeamDiagram: React.FC<BeamDiagramProps> = ({
  distance,
  load,
  reactions = false,
  showAy = false,
  showBy = false,
  showAx = false,
  width = '100%',
  height = 154,
}) => {
  // 6 m span mapped between x = 40 (support A) and x = 280 (support B)
  const x = 40 + distance * 40;
  const renderReactions = reactions || showAy || showBy || showAx;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Six metre beam with pin A and roller B. A downward ${load} kilonewton load is ${distance} metres from A.`}
    >
      <Svg
        width={width}
        height={height}
        viewBox="0 0 320 154"
      >
        {/* Main beam horizontal member */}
        <Line x1={40} y1={72} x2={280} y2={72} stroke={colors.ink} strokeWidth={5} />

        {/* Supports or Reaction Arrows */}
        {renderReactions ? (
          <>
            {/* Ay reaction arrow at A */}
            {(reactions || showAy) && (
              <>
                <Line x1={40} y1={115} x2={40} y2={75} stroke={colors.roseText} strokeWidth={2.5} />
                <Polygon points="35,84 45,84 40,75" fill={colors.roseText} />
                <Label
                  x={48}
                  y={103}
                  fill={colors.roseText}
                  fontSize={12}
                  fontFamily={typography.fontFamily.bold}
                >
                  Ay
                </Label>
              </>
            )}

            {/* By reaction arrow at B */}
            {(reactions || showBy) && (
              <>
                <Line x1={280} y1={115} x2={280} y2={75} stroke={colors.roseText} strokeWidth={2.5} />
                <Polygon points="275,84 285,84 280,75" fill={colors.roseText} />
                <Label
                  x={253}
                  y={103}
                  fill={colors.roseText}
                  fontSize={12}
                  fontFamily={typography.fontFamily.bold}
                >
                  By
                </Label>
              </>
            )}

            {/* Ax horizontal reaction arrow at A */}
            {(reactions || showAx) && (
              <>
                <Line x1={12} y1={72} x2={40} y2={72} stroke={colors.roseText} strokeWidth={2.5} />
                <Polygon points="31,67 31,77 40,72" fill={colors.roseText} />
                <Label
                  x={15}
                  y={61}
                  fill={colors.roseText}
                  fontSize={12}
                  fontFamily={typography.fontFamily.bold}
                >
                  Ax
                </Label>
              </>
            )}
          </>
        ) : (
          <>
            {/* Pin Support at A */}
            <Polygon points="40,75 28,94 52,94" fill={colors.roseText} />
            <Line x1={24} y1={95} x2={56} y2={95} stroke={colors.roseText} strokeWidth={2} />

            {/* Roller Support at B */}
            <Polygon points="280,75 268,94 292,94" fill={colors.roseText} />
            <Line
              x1={264}
              y1={99}
              x2={296}
              y2={99}
              stroke={colors.roseText}
              strokeWidth={3}
              strokeDasharray="4 3"
            />
          </>
        )}

        {/* Applied Point Load */}
        <Line x1={x} y1={33} x2={x} y2={67} stroke={colors.rose} strokeWidth={3} />
        <Polygon points={`${x - 5},61 ${x + 5},61 ${x},70`} fill={colors.rose} />
        <Label
          x={x}
          y={24}
          textAnchor="middle"
          fontSize={14}
          fontFamily={typography.fontFamily.bold}
          fill={colors.rose}
        >
          {load} kN
        </Label>

        {/* Support Labels */}
        <Label
          x={40}
          y={125}
          textAnchor="middle"
          fontSize={13}
          fontFamily={typography.fontFamily.bold}
          fill={colors.ink}
        >
          A (Pin)
        </Label>
        <Label
          x={280}
          y={125}
          textAnchor="middle"
          fontSize={13}
          fontFamily={typography.fontFamily.bold}
          fill={colors.ink}
        >
          B (Roller)
        </Label>

        {/* Dimension Callout */}
        <Label
          x={160}
          y={147}
          textAnchor="middle"
          fontSize={12}
          fontFamily={typography.fontFamily.medium}
          fill={colors.muted}
        >
          {distance} m from A · 6 m total span
        </Label>
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
});
