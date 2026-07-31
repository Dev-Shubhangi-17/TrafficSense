import 'package:flutter/material.dart';

// Ahmedabad Junctions coordinates mapping
class GeoCoord {
  final String label;
  final double lat;
  final double lng;
  GeoCoord(this.label, this.lat, this.lng);
}

final Map<String, GeoCoord> ahmedabadNodes = {
  'A': GeoCoord('Vastrapur Junction', 23.0300, 72.5600),
  'B': GeoCoord('Panjrapole Circle', 23.0250, 72.5700),
  'C': GeoCoord('IIM Ahmedabad Crossing', 23.0180, 72.5650),
  'D': GeoCoord('Nehrunagar Circle', 23.0150, 72.5800),
  'E': GeoCoord('Income Tax Circle', 23.0350, 72.5850),
  'F': GeoCoord('Usmanpura Junction', 23.0450, 72.5750)
};

class RegionMapWidget extends StatelessWidget {
  final Map<String, dynamic> trafficData;
  final List<dynamic>? optimalPath;

  const RegionMapWidget({
    super.key,
    required this.trafficData,
    this.optimalPath
  });

  @override
  Widget build(BuildContext context) {
    // Extract road density rates
    final roadStates = trafficData['road_states'] as List<dynamic>? ?? [];
    final Map<String, double> nodeDensities = {};

    for (var road in roadStates) {
      final String src = road['source'] ?? '';
      final double density = (road['density_percent'] as num? ?? 0.0).toDouble();
      nodeDensities[src] = density;
    }

    return Container(
      height: 250,
      decoration: BoxDecoration(
        color: const Color(0xFF04060A),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white10),
      ),
      clipBehavior: Clip.antiAlias,
      child: Stack(
        children: [
          // Custom Canvas Map
          Positioned.fill(
            child: CustomPaint(
              painter: AhmedabadMapPainter(
                nodeDensities: nodeDensities,
                optimalPath: optimalPath?.cast<String>(),
              ),
            ),
          ),
          
          // HUD Metadata overlay
          Positioned(
            top: 12,
            left: 12,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, py: 4),
              decoration: BoxDecoration(
                color: Colors.black54,
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: Colors.white10),
              ),
              child: const Row(
                children: [
                  Icon(Icons.map, size: 12, color: Color(0xFF06B6D4)),
                  SizedBox(width: 4),
                  Text(
                    'AHMEDABAD METRO GRID',
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Colors.white70),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class AhmedabadMapPainter extends CustomPainter {
  final Map<String, double> nodeDensities;
  final List<String>? optimalPath;

  AhmedabadMapPainter({
    required this.nodeDensities,
    required this.optimalPath
  });

  @override
  void paint(Canvas canvas, Size size) {
    // Lat/Lng Bounding Limits (lock viewport)
    const double minLat = 23.0100;
    const double maxLat = 23.0500;
    const double minLng = 72.5500;
    const double maxLng = 72.5900;

    // Helper: Map Geo Lat/Lng to pixel positions on Canvas
    Offset mapToPixel(double lat, double lng) {
      final double x = ((lng - minLng) / (maxLng - minLng)) * size.width;
      // Invert Y coordinate since Canvas origin is Top-Left
      final double y = size.height - (((lat - minLat) / (maxLat - minLat)) * size.height);
      return Offset(x, y);
    }

    final Paint roadPaint = Paint()
      ..color = Colors.white.withOpacity(0.08)
      ..strokeWidth = 2.0
      ..style = PaintingStyle.stroke;

    final Paint activePathPaint = Paint()
      ..color = const Color(0xFF06B6D4)
      ..strokeWidth = 4.0
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    final Paint boundaryPaint = Paint()
      ..color = const Color(0xFF06B6D4).withOpacity(0.1)
      ..strokeWidth = 1.0
      ..style = PaintingStyle.stroke;

    // Draw boundary box
    canvas.drawRect(
      Rect.fromLTWH(10, 10, size.width - 20, size.height - 20),
      boundaryPaint,
    );

    // Coordinate points registry
    final Map<String, Offset> pixelOffsets = {};
    ahmedabadNodes.forEach((id, geo) {
      pixelOffsets[id] = mapToPixel(geo.lat, geo.lng);
    });

    // 1. Draw Default Roads grid corridors (A-F network links)
    final List<List<String>> links = [
      ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'A'],
      ['B', 'D'], ['C', 'E']
    ];

    for (var link in links) {
      final Offset? p1 = pixelOffsets[link[0]];
      final Offset? p2 = pixelOffsets[link[1]];
      if (p1 != null && p2 != null) {
        canvas.drawLine(p1, p2, roadPaint);
      }
    }

    // 2. Overlay calculated optimal alternate path polyline
    if (optimalPath != null && optimalPath!.length > 1) {
      final Path routePath = Path();
      final Offset startPoint = pixelOffsets[optimalPath![0]]!;
      routePath.moveTo(startPoint.dx, startPoint.dy);

      for (int i = 1; i < optimalPath!.length; i++) {
        final Offset point = pixelOffsets[optimalPath![i]]!;
        routePath.lineTo(point.dx, point.dy);
      }
      canvas.drawPath(routePath, activePathPaint);
    }

    // 3. Draw Junction Node circles with dynamic congestion color badges
    ahmedabadNodes.forEach((id, geo) {
      final Offset? pos = pixelOffsets[id];
      if (pos == null) return;

      final double density = nodeDensities[id] ?? 0.0;
      Color nodeColor = const Color(0xFF10B981); // Green (Optimal)
      if (density > 80) {
        nodeColor = const Color(0xFFEF4444); // Red (Gridlock)
      } else if (density > 45) {
        nodeColor = const Color(0xFFF59E0B); // Yellow (Moderate)
      }

      // Glow effect paint
      final Paint glowPaint = Paint()
        ..color = nodeColor.withOpacity(0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6);
      canvas.drawCircle(pos, 9.0, glowPaint);

      // Core solid paint
      final Paint corePaint = Paint()..color = nodeColor;
      canvas.drawCircle(pos, 5.0, corePaint);

      // Border outline paint
      final Paint borderPaint = Paint()
        ..color = const Color(0xFF080B11)
        ..strokeWidth = 1.5
        ..style = PaintingStyle.stroke;
      canvas.drawCircle(pos, 5.0, borderPaint);

      // Render Node label (e.g. A, B, C...)
      const textStyle = TextStyle(
        color: Colors.white70,
        fontSize: 10,
        fontWeight: FontWeight.bold,
      );
      final textPainter = TextPainter(
        text: TextSpan(text: id, style: textStyle),
        textDirection: TextDirection.ltr,
      );
      textPainter.layout();
      textPainter.paint(canvas, Offset(pos.dx + 8, pos.dy - 6));
    });
  }

  @override
  bool shouldRepaint(covariant AhmedabadMapPainter oldDelegate) {
    return oldDelegate.nodeDensities != nodeDensities ||
        oldDelegate.optimalPath != optimalPath;
  }
}
