import 'dart:convert';
import 'dart:async';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'widgets/region_map.dart';

void main() {
  runApp(const SmartCityApp());
}

class SmartCityApp extends StatelessWidget {
  const SmartCityApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'CityTransit Citizen App',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.dark,
      darkTheme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        colorSchemeSeed: const Color(0xFF06B6D4),
        scaffoldBackgroundColor: const Color(0xFF080B11),
        cardTheme: CardTheme(
          color: const Color(0xFF0F1420),
          elevation: 4,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: Colors.white10),
          ),
        ),
      ),
      home: const LoginScreen(),
    );
  }
}

// -----------------------------------------------------------------
// AUTHENTICATION: Login Screen
// -----------------------------------------------------------------
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final TextEditingController _usernameController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  bool _loading = false;
  String _error = '';

  Future<void> _attemptLogin() async {
    final user = _usernameController.text.trim();
    final pass = _passwordController.text;

    if (user.isEmpty || pass.isEmpty) {
      setState(() => _error = 'Please enter credentials.');
      return;
    }

    setState(() {
      _loading = true;
      _error = '';
    });

    final payload = jsonEncode({'username': user, 'password': pass});

    // Try Android emulator address
    try {
      final response = await http.post(
        Uri.parse('http://10.0.2.2:8000/api/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: payload,
      );
      if (response.statusCode == 200) {
        _handleSuccess(response.body);
        return;
      } else {
        final err = jsonDecode(response.body);
        throw Exception(err['detail'] ?? 'Login failed');
      }
    } catch (_) {
      // Try localhost fallback (web/desktop runs)
      try {
        final response = await http.post(
          Uri.parse('http://localhost:8000/api/auth/login'),
          headers: {'Content-Type': 'application/json'},
          body: payload,
        );
        if (response.statusCode == 200) {
          _handleSuccess(response.body);
          return;
        } else {
          final err = jsonDecode(response.body);
          throw Exception(err['detail'] ?? 'Login failed');
        }
      } catch (err) {
        setState(() {
          _error = err.toString().contains('Login failed') 
              ? 'Invalid username or password.' 
              : 'Cannot connect to authentication service.';
          _loading = false;
        });
      }
    }
  }

  void _handleSuccess(String responseBody) {
    final data = jsonDecode(responseBody);
    final String token = data['access_token'];
    final String user = data['username'];
    
    setState(() => _loading = false);
    
    // Redirect to main screens carrying token session
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(
        builder: (context) => MainNavigationScreen(token: token, username: user),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Icon(Icons.security, size: 70, color: Color(0xFF06B6D4)),
              const SizedBox(height: 16),
              const Text(
                'CityTransit Portal',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, letterSpacing: -0.5),
              ),
              const Text(
                'Citizen Authentication Gateway',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: Colors.white54),
              ),
              const SizedBox(height: 32),
              if (_error.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.red.withOpacity(0.08),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.redAccent.withOpacity(0.2)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.error_outline, color: Colors.redAccent, size: 18),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(_error, style: const TextStyle(color: Colors.redAccent, fontSize: 12)),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
              TextField(
                controller: _usernameController,
                decoration: const InputDecoration(
                  labelText: 'Username',
                  prefixIcon: Icon(Icons.person_outline),
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _passwordController,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Password',
                  prefixIcon: Icon(Icons.lock_outline),
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 24),
              ElevatedButton(
                onPressed: _loading ? null : _attemptLogin,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF06B6D4),
                  foregroundColor: Colors.black,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                child: _loading 
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black))
                    : const Text('Sign In', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
              const SizedBox(height: 20),
              const Text(
                'Citizen logins: citizen / user123',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.white30, fontSize: 11),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

// -----------------------------------------------------------------
// SHELL: Main Navigation Screen (Handles Tabs)
// -----------------------------------------------------------------
class MainNavigationScreen extends StatefulWidget {
  final String token;
  final String username;
  
  const MainNavigationScreen({super.key, required this.token, required this.username});

  @override
  State<MainNavigationScreen> createState() => _MainNavigationScreenState();
}

class _MainNavigationScreenState extends State<MainNavigationScreen> with SingleTickerProviderStateMixin {
  late TabController _tabController;
  Timer? _notificationPollTimer;
  int _lastNotificationId = 0;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 4, vsync: this);
    _startNotificationPolling();
  }

  @override
  void dispose() {
    _notificationPollTimer?.cancel();
    _tabController.dispose();
    super.dispose();
  }

  void _startNotificationPolling() {
    _pollNotifications();
    _notificationPollTimer = Timer.periodic(const Duration(seconds: 4), (timer) {
      _pollNotifications();
    });
  }

  Future<void> _pollNotifications() async {
    try {
      final response = await http.get(Uri.parse('http://10.0.2.2:8000/api/notifications/active'));
      if (response.statusCode == 200) {
        _processNotifications(response.body);
        return;
      }
    } catch (_) {
      try {
        final response = await http.get(Uri.parse('http://localhost:8000/api/notifications/active'));
        if (response.statusCode == 200) {
          _processNotifications(response.body);
        }
      } catch (__) {}
    }
  }

  void _processNotifications(String body) {
    final List<dynamic> notifs = jsonDecode(body);
    if (notifs.isEmpty) return;
    
    final latestNotif = notifs[0];
    final latestId = latestNotif['id'] as int;
    
    if (_lastNotificationId == 0) {
      _lastNotificationId = latestId;
      return;
    }
    
    if (latestId > _lastNotificationId) {
      _lastNotificationId = latestId;
      
      final String msg = latestNotif['message'];
      final String type = latestNotif['type'];
      
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Row(
              children: [
                Icon(
                  type == 'EMERGENCY' ? Icons.local_police : (type == 'ACCIDENT' ? Icons.error_outline : Icons.warning_amber),
                  color: Colors.white,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '🚨 CITIZEN SAFETY ALERT: $type 🚨',
                        style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF06B6D4)),
                      ),
                      Text(msg, style: const TextStyle(fontSize: 12)),
                    ],
                  ),
                ),
              ],
            ),
            backgroundColor: const Color(0xFF0F1420),
            duration: const Duration(seconds: 5),
            behavior: SnackBarBehavior.floating,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: const BorderSide(color: Color(0xFF06B6D4)),
            ),
          ),
        );
      }
    }
  }

  void _logout() {
    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (context) => const LoginScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Welcome, ${widget.username}'),
        centerTitle: false,
        actions: [
          IconButton(
            icon: const Icon(Icons.logout, color: Colors.redAccent),
            tooltip: 'Log Out',
            onPressed: _logout,
          ),
        ],
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          HomeScreen(token: widget.token),
          RouteFinderScreen(token: widget.token),
          AlertsScreen(token: widget.token),
          EcoRewardsScreen(token: widget.token),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: Colors.white10, width: 0.5)),
        ),
        child: TabBar(
          controller: _tabController,
          indicatorColor: const Color(0xFF06B6D4),
          labelColor: const Color(0xFF06B6D4),
          unselectedLabelColor: Colors.white38,
          tabs: const [
            Tab(icon: Icon(Icons.dashboard), text: 'Live Feed'),
            Tab(icon: Icon(Icons.navigation), text: 'Eco-Route'),
            Tab(icon: Icon(Icons.notifications), text: 'City Alerts'),
            Tab(icon: Icon(Icons.wallet_giftcard), text: 'Eco-Rewards'),
          ],
        ),
      ),
    );
  }
}

// -----------------------------------------------------------------
// TAB 1: Live Traffic status (Dynamic Selector Added)
// -----------------------------------------------------------------
class HomeScreen extends StatefulWidget {
  final String token;
  const HomeScreen({super.key, required this.token});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  Map<String, dynamic> _trafficData = {};
  List<dynamic> _videoList = [];
  String? _selectedVideoId;
  bool _loading = true;
  bool _offline = false;
  Timer? _pollTimer;

  @override
  void initState() {
    super.initState();
    _fetchJunctions().then((_) {
      _fetchTelemetry();
      _pollTimer = Timer.periodic(const Duration(seconds: 3), (timer) => _fetchTelemetry());
    });
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  Future<void> _fetchJunctions() async {
    final headers = {'Authorization': 'Bearer ${widget.token}'};
    try {
      final response = await http.get(
        Uri.parse('http://10.0.2.2:8000/api/video/list'),
        headers: headers,
      );
      if (response.statusCode == 200) {
        final List<dynamic> data = jsonDecode(response.body);
        setState(() {
          _videoList = data;
          if (data.isNotEmpty) {
            _selectedVideoId = data[0]['id'].toString();
          }
        });
        return;
      }
    } catch (_) {
      try {
        final response = await http.get(
          Uri.parse('http://localhost:8000/api/video/list'),
          headers: headers,
        );
        if (response.statusCode == 200) {
          final List<dynamic> data = jsonDecode(response.body);
          setState(() {
            _videoList = data;
            if (data.isNotEmpty) {
              _selectedVideoId = data[0]['id'].toString();
            }
          });
        }
      } catch (__) {}
    }
  }

  Future<void> _fetchTelemetry() async {
    final headers = {'Authorization': 'Bearer ${widget.token}'};
    
    // Append video_id parameter if selected
    final queryParam = _selectedVideoId != null ? '?video_id=$_selectedVideoId' : '';
    
    try {
      final response = await http.get(
        Uri.parse('http://10.0.2.2:8000/api/traffic/current$queryParam'),
        headers: headers,
      );
      if (response.statusCode == 200) {
        _updateState(response.body);
        return;
      }
    } catch (_) {
      try {
        final response = await http.get(
          Uri.parse('http://localhost:8000/api/traffic/current$queryParam'),
          headers: headers,
        );
        if (response.statusCode == 200) {
          _updateState(response.body);
          return;
        }
      } catch (__) {}
    }
    
    if (mounted) {
      setState(() {
        _loading = false;
        _offline = true;
      });
    }
  }

  void _updateState(String body) {
    if (mounted) {
      setState(() {
        _trafficData = jsonDecode(body);
        _loading = false;
        _offline = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final roadStates = _trafficData['road_states'] as List<dynamic>? ?? [];

    return Scaffold(
      body: Column(
        children: [
          // Dynamic Junction Selection Card
          _buildJunctionSelector(),
          
          if (_trafficData['emergency_active'] == true) ...[
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [Colors.redAccent, Colors.blueAccent],
                ),
                borderRadius: BorderRadius.circular(12),
                boxShadow: [
                  BoxShadow(
                    color: Colors.redAccent.withOpacity(0.3),
                    blurRadius: 8,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Row(
                children: [
                  const Icon(Icons.warning, color: Colors.white, size: 24),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      '🚨 SIREN ALERT: Emergency Priority Clearance Active at Junction ${_trafficData['emergency_junction'] ?? 'N/A'}!',
                      style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ),
          ],
          
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _offline
                    ? _buildOfflineScreen()
                    : RefreshIndicator(
                        onRefresh: _fetchTelemetry,
                        child: ListView(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          children: [
                            RegionMapWidget(trafficData: _trafficData),
                            const SizedBox(height: 16),
                            _buildQuickSummaryCard(),
                            const SizedBox(height: 20),
                            Text(
                              'Inter-Node Corridors',
                              style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 10),
                            if (roadStates.isEmpty)
                              const Card(
                                child: Padding(
                                  padding: EdgeInsets.all(24.0),
                                  child: Center(child: Text('No corridors active for this feed.')),
                                ),
                              ),
                            ...roadStates.map((road) => _buildRoadCard(road)),
                          ],
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildJunctionSelector() {
    return Card(
      margin: const EdgeInsets.all(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Row(
              children: [
                Icon(Icons.camera_alt, color: Color(0xFF06B6D4), size: 20),
                SizedBox(width: 8),
                Text('Active Junction:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
              ],
            ),
            DropdownButton<String>(
              value: _selectedVideoId,
              hint: const Text('Select Junction'),
              underline: const SizedBox(),
              items: _videoList.map<DropdownMenuItem<String>>((video) {
                return DropdownMenuItem<String>(
                  value: video['id'].toString(),
                  child: Text(
                    '${video['video_name']} (ID: ${video['id']})',
                    style: const TextStyle(fontSize: 13),
                  ),
                );
              }).toList(),
              onChanged: (val) {
                if (val != null) {
                  setState(() {
                    _selectedVideoId = val;
                    _loading = true;
                  });
                  _fetchTelemetry();
                }
              },
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOfflineScreen() {
    return Padding(
      padding: const EdgeInsets.all(24.0),
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.cloud_off, size: 80, color: Colors.white24),
            const SizedBox(height: 16),
            const Text(
              'Database Server Offline',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            const Text(
              'Unable to fetch smart city analytics. Verify your uvicorn service is active on port 8000.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.white54),
            ),
            const SizedBox(height: 24),
            ElevatedButton(
              onPressed: () {
                setState(() => _loading = true);
                _fetchJunctions().then((_) => _fetchTelemetry());
              },
              child: const Text('Reconnect Server'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildQuickSummaryCard() {
    final double density = (_trafficData['average_density'] as num? ?? 0.0).toDouble();
    final double co2 = (_trafficData['estimated_hourly_co2_kg'] as num? ?? 0.0).toDouble();
    final int vehicles = (_trafficData['total_vehicles'] as num? ?? 0).toInt();

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.network_ping, color: Color(0xFF06B6D4), size: 18),
                const SizedBox(width: 8),
                Text(
                  'METROPOLITAN TELEMETRY',
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                    fontWeight: FontWeight.bold,
                    letterSpacing: 1.2,
                    color: const Color(0xFF06B6D4),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                _buildSummaryItem('Density', '${density.toStringAsFixed(0)}%', density > 50 ? Colors.amber : const Color(0xFF10B981)),
                _buildSummaryItem('CO₂ Rate', '${co2.toStringAsFixed(1)} kg/h', const Color(0xFF6366F1)),
                _buildSummaryItem('Vehicles', '$vehicles', Colors.cyan),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSummaryItem(String label, String value, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(fontSize: 11, color: Colors.white38)),
        const SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: color),
        ),
      ],
    );
  }

  Widget _buildRoadCard(dynamic road) {
    final double density = (road['density_percent'] as num? ?? 0.0).toDouble();
    final String src = road['source'] ?? '';
    final String tgt = road['target'] ?? '';
    final int count = road['vehicle_count'] ?? 0;
    final int queue = road['queue_length'] ?? 0;
    final double co2 = (road['co2_emission_kg'] as num? ?? 0.0).toDouble();

    Color statusColor = const Color(0xFF10B981);
    String statusLbl = 'LOW';
    if (density > 80) {
      statusColor = const Color(0xFFEF4444);
      statusLbl = 'HEAVY';
    } else if (density > 45) {
      statusColor = const Color(0xFFF59E0B);
      statusLbl = 'MODERATE';
    }

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(src, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                    const SizedBox(width: 8),
                    const Icon(Icons.arrow_forward, size: 14, color: Colors.white30),
                    const SizedBox(width: 8),
                    Text(tgt, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  'Cars: $count | Stopped: $queue | CO₂: ${co2.toStringAsFixed(1)} kg',
                  style: const TextStyle(fontSize: 12, color: Colors.white38),
                ),
              ],
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, py: 6),
              decoration: BoxDecoration(
                color: statusColor.withOpacity(0.08),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: statusColor.withOpacity(0.2)),
              ),
              child: Text(
                statusLbl,
                style: TextStyle(color: statusColor, fontSize: 11, fontWeight: FontWeight.bold),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// -----------------------------------------------------------------
// TAB 2: Navigation & Route Finder
// -----------------------------------------------------------------
class RouteFinderScreen extends StatefulWidget {
  final String token;
  const RouteFinderScreen({super.key, required this.token});

  @override
  State<RouteFinderScreen> createState() => _RouteFinderScreenState();
}

class _RouteFinderScreenState extends State<RouteFinderScreen> {
  String _start = 'A';
  String _end = 'E';
  bool _loading = false;
  String _error = '';
  Map<String, dynamic>? _routeData;
  final List<String> _nodes = ['A', 'B', 'C', 'D', 'E', 'F'];

  Future<void> _queryEcoRoute() async {
    if (_start == _end) {
      setState(() {
        _error = 'Origin and destination must be different.';
        _routeData = null;
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = '';
      _routeData = null;
    });

    final body = jsonEncode({'start': _start, 'end': _end});
    final headers = {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ${widget.token}'
    };

    try {
      final response = await http.post(
        Uri.parse('http://10.0.2.2:8000/api/route/optimal'),
        headers: headers,
        body: body,
      );
      if (response.statusCode == 200) {
        _updateRouteData(response.body);
        return;
      }
    } catch (_) {
      try {
        final response = await http.post(
          Uri.parse('http://localhost:8000/api/route/optimal'),
          headers: headers,
          body: body,
        );
        if (response.statusCode == 200) {
          _updateRouteData(response.body);
          return;
        }
      } catch (err) {
        setState(() {
          _error = 'Cannot reach route calculator service.';
          _loading = false;
        });
      }
    }
  }

  void _updateRouteData(String body) {
    setState(() {
      _routeData = jsonDecode(body);
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _buildSelectionForm(),
            const SizedBox(height: 20),
            ElevatedButton.icon(
              onPressed: _loading ? null : _queryEcoRoute,
              icon: _loading 
                  ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Icon(Icons.route),
              label: const Text('Find Optimal Eco-Route'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF06B6D4),
                foregroundColor: Colors.black,
                padding: const EdgeInsets.symmetric(vertical: 14),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
              ),
            ),
            if (_error.isNotEmpty) ...[
              const SizedBox(height: 16),
              Text(_error, style: const TextStyle(color: Colors.redAccent, fontWeight: FontWeight.bold, fontSize: 13)),
            ],
            if (_routeData != null) ...[
              const SizedBox(height: 24),
              RegionMapWidget(
                trafficData: const {'road_states': []},
                optimalPath: _routeData!['optimal_path'],
              ),
              const SizedBox(height: 20),
              _buildRouteResultsView(),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildSelectionForm() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Origin Node', style: TextStyle(color: Colors.white38, fontSize: 11)),
                  DropdownButton<String>(
                    value: _start,
                    isExpanded: true,
                    items: _nodes.map((n) => DropdownMenuItem(value: n, child: Text(n))).toList(),
                    onChanged: (val) {
                      if (val != null) setState(() => _start = val);
                    },
                  ),
                ],
              ),
            ),
            const SizedBox(width: 24),
            const Icon(Icons.swap_horiz, color: Colors.white24),
            const SizedBox(width: 24),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('Destination Node', style: TextStyle(color: Colors.white38, fontSize: 11)),
                  DropdownButton<String>(
                    value: _end,
                    isExpanded: true,
                    items: _nodes.map((n) => DropdownMenuItem(value: n, child: Text(n))).toList(),
                    onChanged: (val) {
                      if (val != null) setState(() => _end = val);
                    },
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRouteResultsView() {
    final List<dynamic> path = _routeData!['optimal_path'] ?? [];
    final double optTime = (_routeData!['optimal_travel_time_sec'] as num? ?? 0.0).toDouble();
    final double baseTime = (_routeData!['baseline_travel_time_sec'] as num? ?? 0.0).toDouble();
    final double optCo2 = (_routeData!['optimal_co2_kg'] as num? ?? 0.0).toDouble();
    final double savedCo2Percent = (_routeData!['co2_saved_percent'] as num? ?? 0.0).toDouble();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Dynamic Node Recommendations',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: Colors.white60),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: const Color(0xFF0F1420),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.white10),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              for (int i = 0; i < path.length; i++) ...[
                if (i > 0) const Icon(Icons.chevron_right, color: Colors.white24, size: 18),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  decoration: BoxDecoration(
                    color: path[i] == _start || path[i] == _end 
                        ? const Color(0xFF06B6D4).withOpacity(0.12)
                        : Colors.white10,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    path[i],
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: path[i] == _start || path[i] == _end ? const Color(0xFF06B6D4) : Colors.white,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _buildPathMetricCard('Optimal Eco Path', 'Time: ${optTime.toStringAsFixed(0)}s\nCO₂: ${(optCo2 * 1000).toStringAsFixed(0)}g', const Color(0xFF10B981)),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _buildPathMetricCard('Standard Shortest', 'Time: ${baseTime.toStringAsFixed(0)}s\nCO₂: ${(_routeData!['baseline_co2_kg'] * 1000).toStringAsFixed(0)}g', Colors.white24),
            ),
          ],
        ),
        if (savedCo2Percent > 0) ...[
          const SizedBox(height: 16),
          Builder(builder: (context) {
            final double optCo2Kg = (_routeData!['optimal_co2_kg'] as num? ?? 0.0).toDouble();
            final double baseCo2Kg = (_routeData!['baseline_co2_kg'] as num? ?? 0.0).toDouble();
            final double savedCo2G = (baseCo2Kg - optCo2Kg) * 1000.0;
            final double credits = (savedCo2G / 10.0).roundToDouble();
            
            return Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFF10B981).withOpacity(0.08),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: const Color(0xFF10B981).withOpacity(0.2)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.star_border, color: Color(0xFF10B981), size: 20),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'By taking this alternate route, you saved ${savedCo2G.toStringAsFixed(0)}g of CO₂ and earned ${credits.toStringAsFixed(0)} Green Credits! 🌿',
                      style: const TextStyle(color: Color(0xFF10B981), fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ],
    );
  }

  Widget _buildPathMetricCard(String title, String details, Color themeColor) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: const Color(0xFF0F1420),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: themeColor.withOpacity(0.35)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13, color: themeColor)),
          const SizedBox(height: 6),
          Text(details, style: const TextStyle(fontSize: 12, color: Colors.white70, height: 1.4)),
        ],
      ),
    );
  }
}

// -----------------------------------------------------------------
// TAB 3: City Traffic Alerts
// -----------------------------------------------------------------
class AlertsScreen extends StatefulWidget {
  final String token;
  const AlertsScreen({super.key, required this.token});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  List<dynamic> _notifications = [];
  bool _loading = true;
  Timer? _refreshTimer;

  @override
  void initState() {
    super.initState();
    _fetchNotifications();
    _refreshTimer = Timer.periodic(const Duration(seconds: 3), (timer) {
      _fetchNotifications();
    });
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    super.dispose();
  }

  Future<void> _fetchNotifications() async {
    try {
      final response = await http.get(Uri.parse('http://10.0.2.2:8000/api/notifications/active'));
      if (response.statusCode == 200) {
        if (mounted) {
          setState(() {
            _notifications = jsonDecode(response.body);
            _loading = false;
          });
        }
        return;
      }
    } catch (_) {
      try {
        final response = await http.get(Uri.parse('http://localhost:8000/api/notifications/active'));
        if (response.statusCode == 200) {
          if (mounted) {
            setState(() {
              _notifications = jsonDecode(response.body);
              _loading = false;
            });
          }
          return;
        }
      } catch (__) {}
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _fetchNotifications,
              child: _notifications.isEmpty
                  ? const Center(
                      child: Text(
                        'No active alerts.\nAll Ahmedabad zones operating normally.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: Colors.white38),
                      ),
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: _notifications.length,
                      itemBuilder: (context, i) {
                        final notif = _notifications[i];
                        IconData icon = Icons.info_outline;
                        Color color = const Color(0xFF06B6D4);
                        
                        final String type = notif['type'] ?? '';
                        if (type == 'EMERGENCY') {
                          icon = Icons.local_police;
                          color = const Color(0xFF3B82F6);
                        } else if (type == 'ACCIDENT') {
                          icon = Icons.error_outline;
                          color = const Color(0xFFEF4444);
                        } else if (type == 'CONGESTION') {
                          icon = Icons.warning_amber_outlined;
                          color = const Color(0xFFF59E0B);
                        }
                        
                        return Card(
                          margin: const EdgeInsets.only(bottom: 12),
                          child: ListTile(
                            leading: Icon(icon, color: color, size: 28),
                            title: Text(
                              notif['message'] ?? '',
                              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                            ),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 4.0),
                              child: Text(
                                'Junction: ${notif['junction']} • ${notif['timestamp'].substring(11, 19)}',
                                style: const TextStyle(fontSize: 10, color: Colors.white30),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
            ),
    );
  }
}

class EcoRewardsScreen extends StatefulWidget {
  final String token;
  const EcoRewardsScreen({super.key, required this.token});

  @override
  State<EcoRewardsScreen> createState() => _EcoRewardsScreenState();
}

class _EcoRewardsScreenState extends State<EcoRewardsScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Eco Wallet Card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(20.0),
                child: Column(
                  children: [
                    const Icon(Icons.stars, color: Color(0xFF10B981), size: 48),
                    const SizedBox(height: 12),
                    const Text(
                      'Green Eco-Wallet Balance',
                      style: TextStyle(color: Colors.white38, fontSize: 13),
                    ),
                    const SizedBox(height: 6),
                    const Text(
                      '185 Credits',
                      style: TextStyle(color: Color(0xFF10B981), fontSize: 32, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(height: 16),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: Colors.white10,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Text(
                        '🏆 Tier 2: Eco-Pioneer',
                        style: TextStyle(fontSize: 12, color: Colors.white70, fontWeight: FontWeight.w600),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Offset Impact: ~1.85 kg of total CO₂ saved',
                      style: TextStyle(fontSize: 11, color: Colors.white54, fontStyle: FontStyle.italic),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 20),
            
            // Leaderboard Panel
            Text(
              'Metropolitan Citizen Leaderboard',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 10),
            
            _buildLeaderboardRow(1, 'Pratik (You)', '185 Credits', const Color(0xFF10B981)),
            _buildLeaderboardRow(2, 'Aarav', '160 Credits', Colors.white70),
            _buildLeaderboardRow(3, 'Diya', '145 Credits', Colors.white70),
            _buildLeaderboardRow(4, 'Meera', '120 Credits', Colors.white54),
            _buildLeaderboardRow(5, 'Vivaan', '90 Credits', Colors.white30),
          ],
        ),
      ),
    );
  }

  Widget _buildLeaderboardRow(int rank, String name, String score, Color textColor) {
    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        leading: CircleAvatar(
          backgroundColor: rank == 1 ? const Color(0xFF10B981).withOpacity(0.2) : Colors.white10,
          child: Text(
            '$rank',
            style: TextStyle(
              fontWeight: FontWeight.bold,
              color: rank == 1 ? const Color(0xFF10B981) : Colors.white70,
            ),
          ),
        ),
        title: Text(name, style: TextStyle(fontWeight: FontWeight.bold, color: textColor)),
        trailing: Text(
          score,
          style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF10B981)),
        ),
      ),
    );
  }
}
