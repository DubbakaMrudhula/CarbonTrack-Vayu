package com.sustainability.geo.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

public final class GeoMath {

    public static final double EARTH_RADIUS_KM = 6371.0088;
    public static final int MAX_ROUTE_POINTS = 1500;

    private GeoMath() {}

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double rLat1 = Math.toRadians(lat1);
        double rLat2 = Math.toRadians(lat2);
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);

        double sinLat = Math.sin(dLat / 2.0);
        double sinLon = Math.sin(dLon / 2.0);
        double a = sinLat * sinLat + Math.cos(rLat1) * Math.cos(rLat2) * sinLon * sinLon;
        double clamped = Math.max(0.0, Math.min(1.0, a));
        double c = 2.0 * Math.atan2(Math.sqrt(clamped), Math.sqrt(1.0 - clamped));
        return EARTH_RADIUS_KM * c;
    }

    public static String normalizeQuery(String query) {
        if (query == null) {
            return "";
        }
        return query.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    public static String sha256Hex(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm not available", ex);
        }
    }

    public static String round4(double val) {
        return BigDecimal.valueOf(val).setScale(4, RoundingMode.HALF_UP).toPlainString();
    }

    public static String formatCoord6(double val) {
        return String.format(Locale.US, "%.6f", val);
    }

    public static List<List<Double>> simplifyToMaxPoints(List<double[]> rawPoints, int maxPoints) {
        if (rawPoints == null || rawPoints.isEmpty()) {
            return List.of();
        }
        if (rawPoints.size() <= maxPoints || maxPoints < 2) {
            return toDoubleLists(rawPoints);
        }

        double maxDev = maxSpread(rawPoints);
        double low = 0.0;
        double high = Math.max(maxDev, 1.0);
        List<double[]> best = rawPoints;

        for (int iter = 0; iter < 32; iter++) {
            double mid = (low + high) / 2.0;
            List<double[]> candidate = douglasPeucker(rawPoints, mid);
            if (candidate.size() <= maxPoints) {
                best = candidate;
                high = mid;
            } else {
                low = mid;
            }
        }

        if (best.size() > maxPoints) {
            best = douglasPeucker(rawPoints, high * 1.5);
        }
        if (best.size() > maxPoints) {
            // Hard deterministic decimation fallback preserving first and last points
            List<double[]> reduced = new ArrayList<>(maxPoints);
            int lastIdx = best.size() - 1;
            double step = (double) lastIdx / (maxPoints - 1);
            for (int i = 0; i < maxPoints - 1; i++) {
                reduced.add(best.get((int) Math.floor(i * step)));
            }
            reduced.add(best.get(lastIdx));
            best = reduced;
        }
        return toDoubleLists(best);
    }

    private static List<List<Double>> toDoubleLists(List<double[]> pts) {
        List<List<Double>> out = new ArrayList<>(pts.size());
        for (double[] p : pts) {
            out.add(List.of(p[0], p[1]));
        }
        return out;
    }

    private static double maxSpread(List<double[]> pts) {
        double minLat = Double.POSITIVE_INFINITY;
        double maxLat = Double.NEGATIVE_INFINITY;
        double minLon = Double.POSITIVE_INFINITY;
        double maxLon = Double.NEGATIVE_INFINITY;
        for (double[] p : pts) {
            if (p[0] < minLat) minLat = p[0];
            if (p[0] > maxLat) maxLat = p[0];
            if (p[1] < minLon) minLon = p[1];
            if (p[1] > maxLon) maxLon = p[1];
        }
        return Math.hypot(maxLat - minLat, maxLon - minLon);
    }

    private static List<double[]> douglasPeucker(List<double[]> pts, double epsilon) {
        int n = pts.size();
        if (n < 3) {
            return pts;
        }
        boolean[] keep = new boolean[n];
        keep[0] = true;
        keep[n - 1] = true;

        int[] stackStart = new int[n];
        int[] stackEnd = new int[n];
        int top = 0;
        stackStart[top] = 0;
        stackEnd[top] = n - 1;
        top++;

        while (top > 0) {
            top--;
            int start = stackStart[top];
            int end = stackEnd[top];
            double maxDist = -1.0;
            int index = -1;

            double[] a = pts.get(start);
            double[] b = pts.get(end);
            double cosLat = Math.cos(Math.toRadians((a[0] + b[0]) * 0.5));

            for (int i = start + 1; i < end; i++) {
                double d = perpendicularDistance(pts.get(i), a, b, cosLat);
                if (d > maxDist) {
                    maxDist = d;
                    index = i;
                }
            }

            if (index != -1 && maxDist > epsilon) {
                keep[index] = true;
                if (index - start > 1) {
                    stackStart[top] = start;
                    stackEnd[top] = index;
                    top++;
                }
                if (end - index > 1) {
                    stackStart[top] = index;
                    stackEnd[top] = end;
                    top++;
                }
            }
        }

        List<double[]> result = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            if (keep[i]) {
                result.add(pts.get(i));
            }
        }
        return result;
    }

    private static double perpendicularDistance(double[] p, double[] a, double[] b, double cosLat) {
        double ax = a[1] * cosLat;
        double ay = a[0];
        double bx = b[1] * cosLat;
        double by = b[0];
        double px = p[1] * cosLat;
        double py = p[0];

        double dx = bx - ax;
        double dy = by - ay;
        double lenSq = dx * dx + dy * dy;
        if (lenSq == 0.0) {
            return Math.hypot(px - ax, py - ay);
        }
        return Math.abs(dy * px - dx * py + bx * ay - by * ax) / Math.sqrt(lenSq);
    }
}
