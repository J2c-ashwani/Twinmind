import 'package:flutter/material.dart';
import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:share_plus/share_plus.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'package:twinmind/services/api_service.dart';
import 'package:twinmind/services/attribution_service.dart';
import 'package:twinmind/services/auth_service.dart';

void _onboardingDebugLog(String message) {
  if (kDebugMode) {
    print(message);
  }
}

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final ApiService _api = ApiService();
  final AuthService _auth = AuthService();
  final ScrollController _scrollController = ScrollController();

  int currentScreen = 1;
  final int totalScreens = 5;

  List<Question> questions = [];
  Map<int, QuestionAnswer> answers = {};
  Map<int, String> otherTextInputs = {};
  Map<int, Set<String>> multiSelectAnswers = {};

  bool isLoading = false;
  bool isGenerating = false;
  bool showSignup = false;
  bool showIntro = true;
  bool showReveal = false;
  Map<String, dynamic>? _generatedResult;
  String _referralCode = '';

  // Signup form state
  final TextEditingController _nameController = TextEditingController();
  final TextEditingController _emailController = TextEditingController();
  final TextEditingController _passwordController = TextEditingController();
  String signupError = '';

  @override
  void initState() {
    super.initState();
    _loadQuestions();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    _nameController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _loadQuestions() async {
    try {
      final qs = await _api.getQuestions();
      setState(() {
        questions = qs.map((q) => Question.fromJson(q)).toList();
      });
    } catch (e) {
      _showError('Failed to load questions: $e');
    }
  }

  List<Question> get currentQuestions {
    return questions.where((q) => q.screenNumber == currentScreen).toList();
  }

  void _handleAnswer(int questionId, String selectedOption,
      {bool isOther = false}) {
    setState(() {
      answers[questionId] = QuestionAnswer(
        questionId: questionId,
        selectedOption: isOther ? 'Other' : selectedOption,
        answerText: isOther ? otherTextInputs[questionId] : null,
      );
    });
  }

  void _handleMultiSelect(int questionId, String option, bool selected) {
    setState(() {
      multiSelectAnswers[questionId] ??= {};
      if (selected) {
        multiSelectAnswers[questionId]!.add(option);
      } else {
        multiSelectAnswers[questionId]!.remove(option);
      }
      // Store as comma-separated in answers map for API submission
      if (multiSelectAnswers[questionId]!.isNotEmpty) {
        answers[questionId] = QuestionAnswer(
          questionId: questionId,
          selectedOption: multiSelectAnswers[questionId]!.join(', '),
          answerText: null,
        );
      } else {
        answers.remove(questionId);
      }
    });
  }

  void _handleOtherText(int questionId, String text) {
    setState(() {
      otherTextInputs[questionId] = text;

      // Update answer if "Other" is already selected
      if (answers[questionId]?.selectedOption == 'Other') {
        answers[questionId] = QuestionAnswer(
          questionId: questionId,
          selectedOption: 'Other',
          answerText: text,
        );
      }
    });
  }

  void _handleTextAnswer(int questionId, String text) {
    setState(() {
      answers[questionId] = QuestionAnswer(
        questionId: questionId,
        selectedOption:
            'text', // Per spec: text questions store with selected="text"
        answerText: text,
      );
    });
  }

  bool _canProgress() {
    return currentQuestions.every((q) {
      final answer = answers[q.id];
      if (answer == null) return false;

      if (q.questionType == 'text' || q.questionType == 'number') {
        // For text/number questions: require text input
        return answer.answerText != null &&
            answer.answerText!.trim().isNotEmpty;
      }

      if (q.questionType == 'multiple_select') {
        // For multi-select: require at least one selection
        final selections = multiSelectAnswers[q.id];
        return selections != null && selections.isNotEmpty;
      }

      // For single_choice questions
      if (answer.selectedOption == null) return false;

      // If "Other" is selected, require text input
      if (answer.selectedOption == 'Other') {
        return answer.answerText != null &&
            answer.answerText!.trim().isNotEmpty;
      }

      // Default options: immediately valid
      return true;
    });
  }

  String _getScreenTitle() {
    switch (currentScreen) {
      case 1:
        return "Let's get to know you";
      case 2:
        return 'Your personality';
      case 3:
        return 'Your mindset';
      case 4:
        return 'Your values & lifestyle';
      case 5:
        return 'Your goals & decisions';
      default:
        return 'Tell us about yourself';
    }
  }

  Future<void> _handleNext() async {
    if (currentScreen < totalScreens) {
      setState(() {
        currentScreen++;
      });
      // Scroll to top of next screen after frame renders
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scrollController.hasClients) {
          _scrollController.animateTo(
            0.0,
            duration: const Duration(milliseconds: 300),
            curve: Curves.easeOut,
          );
        }
      });
    } else {
      // All questions answered - show signup form
      setState(() {
        showSignup = true;
      });
    }
  }

  void _handleBack() {
    if (currentScreen > 1) {
      setState(() {
        currentScreen--;
      });
    }
  }

  Future<void> _handleSubmit() async {
    final name = _nameController.text.trim();
    final email = _emailController.text.trim();
    final password = _passwordController.text.trim();

    if (name.isEmpty || email.isEmpty || password.isEmpty) {
      setState(() {
        signupError = 'Please fill in all fields';
      });
      return;
    }

    if (password.length < 6) {
      setState(() {
        signupError = 'Password must be at least 6 characters';
      });
      return;
    }

    setState(() {
      isLoading = true;
      isGenerating = true;
      signupError = '';
    });

    try {
      _onboardingDebugLog('DEBUG: Starting signup process...');
      _onboardingDebugLog('DEBUG: Email entered');

      // Check if already logged in
      var currentUser = _auth.currentUser;
      Session? currentSession;

      if (currentUser != null && currentUser.email == email) {
        _onboardingDebugLog('DEBUG: User already logged in with this email');
        currentSession = _auth.currentSession;
      } else {
        // Not logged in, need to signup/login
        try {
          _onboardingDebugLog('DEBUG: Attempting signup...');
          await _auth.signUpWithEmail(email, password, name);
          _onboardingDebugLog('DEBUG: Signup completed successfully');

          // Login after signup
          _onboardingDebugLog('DEBUG: Logging in after signup...');
          final response = await _auth.signInWithEmail(email, password);
          currentSession = response.session;
          _onboardingDebugLog('DEBUG: Login successful after signup');
        } catch (signupError) {
          _onboardingDebugLog('DEBUG: Signup error: $signupError');

          // Signup failed, try login (account might already exist)
          try {
            _onboardingDebugLog(
                'DEBUG: Signup failed, attempting direct login...');
            final loginResponse = await _auth.signInWithEmail(email, password);
            currentSession = loginResponse.session;
            _onboardingDebugLog('DEBUG: Login successful (account existed)');
          } catch (loginError) {
            _onboardingDebugLog('DEBUG: Login also failed: $loginError');
            throw Exception(
                'Could not create or access account. Please check your credentials.');
          }
        }
      }

      // At this point we MUST have a valid session
      if (currentSession == null || currentSession.accessToken.isEmpty) {
        _onboardingDebugLog(
            'DEBUG: ERROR - No valid session after signup/login');
        throw Exception('Authentication failed. Please try again.');
      }

      final user = currentSession.user;
      final token = currentSession.accessToken;

      _onboardingDebugLog('DEBUG: ✅ Authenticated as: ${user.id}');
      _onboardingDebugLog('DEBUG: Setting API token...');
      _api.setToken(token);

      _onboardingDebugLog('DEBUG: Submitting ${answers.length} answers...');
      // Format answers for API
      final formattedAnswers = answers.values
          .map((a) => {
                'question_id': a.questionId,
                if (a.selectedOption != null)
                  'selected_option': a.selectedOption,
                if (a.answerText != null) 'answer_text': a.answerText,
              })
          .toList();

      _onboardingDebugLog('DEBUG: Calling API submitAnswers...');
      // Submit answers
      await _api.submitAnswers(formattedAnswers, token);
      _onboardingDebugLog('DEBUG: ✅ Answers submitted successfully');

      _onboardingDebugLog('DEBUG: Calling API generatePersonality...');
      // Generate personality
      final generated = await _api.generatePersonality(token);
      _onboardingDebugLog('DEBUG: ✅ Personality generated successfully');

      // Attribute any pending deep-link referral code captured before onboarding signup
      await _attributePendingReferral();

      // Best-effort preload user's own referral code for instant 1-tap viral challenge sharing
      String myRefCode = '';
      try {
        final refData = await _api.getReferralCode();
        myRefCode = (refData['code'] ?? '').toString();
      } catch (_) {}

      if (mounted) {
        setState(() {
          isGenerating = false;
          _generatedResult = generated;
          _referralCode = myRefCode;
          showReveal = true;
        });
      }
    } catch (e) {
      _onboardingDebugLog('DEBUG: Error in signup flow: $e');
      setState(() {
        isGenerating = false;
        signupError = e.toString().replaceAll('Exception: ', '');
      });
    } finally {
      setState(() {
        isLoading = false;
      });
    }
  }

  Future<void> _attributePendingReferral() async {
    try {
      final attribution = AttributionService();
      final pendingCode = await attribution.getPendingReferralCode();
      if (pendingCode != null && pendingCode.trim().isNotEmpty) {
        await _api.submitReferralCode(pendingCode.trim().toUpperCase());
        await attribution.clearPendingReferralCode();
        _onboardingDebugLog('DEBUG: ✅ Attributed pending referral code');
      }
    } catch (e) {
      _onboardingDebugLog('DEBUG: Referral attribution skipped: $e');
    }
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message), backgroundColor: Colors.red[700]),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (questions.isEmpty) {
      return const Scaffold(
        body: Center(
          child: CircularProgressIndicator(),
        ),
      );
    }

    if (isGenerating) {
      return Scaffold(
        body: Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
            ),
          ),
          child: Center(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 120,
                  height: 120,
                  decoration: const BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: [Color(0xFF9333EA), Color(0xFF3B82F6)],
                    ),
                  ),
                  child: const Center(
                    child:
                        Icon(Icons.psychology, size: 60, color: Colors.white),
                  ),
                ),
                const SizedBox(height: 32),
                const Text(
                  'Building Your Digital Mind...',
                  style: TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 16),
                const Padding(
                  padding: EdgeInsets.symmetric(horizontal: 32),
                  child: Text(
                    'Our AI is analyzing your personality and creating your unique digital twin.',
                    style: TextStyle(color: Colors.white70),
                    textAlign: TextAlign.center,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    }

    // 0. Single value explanation screen before Q1
    if (showIntro && answers.isEmpty) {
      return _buildIntroScreen();
    }

    // Signup form after completing all questions
    if (showReveal) {
      return _buildTwinRevealScreen();
    }

    if (showSignup) {
      return _buildSignupForm();
    }

    final progress = currentScreen / totalScreens;

    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
          ),
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24.0),
            child: Column(
              children: [
                // Progress
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text('Screen $currentScreen of $totalScreens',
                            style: const TextStyle(color: Colors.white70)),
                        Text('${(progress * 100).round()}% complete',
                            style: const TextStyle(color: Colors.white70)),
                      ],
                    ),
                    const SizedBox(height: 8),
                    LinearProgressIndicator(
                      value: progress,
                      backgroundColor: Colors.white.withOpacity(0.1),
                      valueColor: const AlwaysStoppedAnimation<Color>(
                        Color(0xFF9333EA),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 32),

                // Questions
                Expanded(
                  child: SingleChildScrollView(
                    controller: _scrollController,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _getScreenTitle(),
                          style: const TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 24),
                        ...currentQuestions.map((q) => _buildQuestion(q)),
                      ],
                    ),
                  ),
                ),

                // Navigation
                const SizedBox(height: 24),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    if (currentScreen > 1)
                      OutlinedButton.icon(
                        onPressed: _handleBack,
                        icon: const Icon(Icons.chevron_left),
                        label: const Text('Back'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: Colors.white,
                          side: const BorderSide(color: Colors.white30),
                        ),
                      )
                    else
                      const SizedBox(width: 100),
                    ElevatedButton(
                      onPressed:
                          _canProgress() && !isLoading ? _handleNext : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF9333EA),
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 32,
                          vertical: 16,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (isLoading)
                            const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          else
                            Text(
                              currentScreen == totalScreens
                                  ? 'Create My Twin'
                                  : 'Next',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 16,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          if (!isLoading && currentScreen < totalScreens)
                            const Icon(Icons.chevron_right,
                                color: Colors.white),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildIntroScreen() {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
          ),
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Spacer(),
                // Icon Header
                Center(
                  child: Container(
                    width: 88,
                    height: 88,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      gradient: const LinearGradient(
                        colors: [Color(0xFF9333EA), Color(0xFF3B82F6)],
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF9333EA).withOpacity(0.4),
                          blurRadius: 24,
                          spreadRadius: 2,
                        ),
                      ],
                    ),
                    child: const Center(
                      child: Text('🪞', style: TextStyle(fontSize: 44)),
                    ),
                  ),
                ),
                const SizedBox(height: 24),

                // Title
                const Text(
                  'Build Your AI Twin',
                  style: TextStyle(
                    fontSize: 28,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                    letterSpacing: -0.5,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 12),

                // Subtitle
                const Text(
                  'TwinGenie learns about your personality, thinking style, and emotional patterns to create a more personal AI experience.',
                  style: TextStyle(
                    fontSize: 15,
                    color: Colors.white70,
                    height: 1.45,
                  ),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 24),

                // Why 35 questions Card
                Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.06),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: const Color(0xFF9333EA).withOpacity(0.3),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Text(
                            'Why 35 questions?',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.bold,
                              color: Color(0xFFC084FC),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: const Color(0xFF3B82F6).withOpacity(0.2),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: const Row(
                              children: [
                                Icon(Icons.timer_outlined, size: 14, color: Color(0xFF60A5FA)),
                                SizedBox(width: 4),
                                Text(
                                  'Takes ~3 mins',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF60A5FA),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      const Text(
                        'These questions create your initial personality baseline, which helps your Twin understand how you think and communicate.',
                        style: TextStyle(
                          fontSize: 14,
                          color: Colors.white70,
                          height: 1.4,
                        ),
                      ),
                      const SizedBox(height: 14),
                      const Text(
                        'Afterwards, your Twin can:',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 8),
                      _buildIntroBullet("Help you reflect on what's on your mind"),
                      const SizedBox(height: 6),
                      _buildIntroBullet('Explore different perspectives with you'),
                      const SizedBox(height: 6),
                      _buildIntroBullet('Remember important context as you continue talking'),
                    ],
                  ),
                ),

                const Spacer(),

                // Action Button
                Container(
                  width: double.infinity,
                  height: 54,
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      colors: [Color(0xFF9333EA), Color(0xFF3B82F6)],
                    ),
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF9333EA).withOpacity(0.4),
                        blurRadius: 16,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: ElevatedButton(
                    onPressed: () {
                      setState(() {
                        showIntro = false;
                      });
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: Colors.transparent,
                      shadowColor: Colors.transparent,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          'Build My Twin',
                          style: TextStyle(
                            fontSize: 17,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                        SizedBox(width: 8),
                        Icon(Icons.arrow_forward_rounded, color: Colors.white, size: 20),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 16),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildIntroBullet(String text) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text('• ', style: TextStyle(color: Color(0xFFC084FC), fontSize: 16, fontWeight: FontWeight.bold)),
        Expanded(
          child: Text(
            text,
            style: const TextStyle(fontSize: 13.5, color: Colors.white70, height: 1.35),
          ),
        ),
      ],
    );
  }

  Widget _buildQuestion(Question q) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 32.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            q.questionText,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w500,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 12),
          if (q.questionType == 'text' || q.questionType == 'number')
            TextField(
              onChanged: (text) => _handleTextAnswer(q.id, text),
              style: const TextStyle(color: Colors.white),
              maxLines: q.questionType == 'number' ? 1 : 3,
              keyboardType: q.questionType == 'number'
                  ? TextInputType.number
                  : TextInputType.multiline,
              decoration: InputDecoration(
                hintText: q.questionType == 'number'
                    ? 'Enter a number...'
                    : 'Share your thoughts...',
                hintStyle: const TextStyle(color: Colors.white54),
                filled: true,
                fillColor: Colors.white.withOpacity(0.05),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: Colors.white.withOpacity(0.2)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide: BorderSide(color: Colors.white.withOpacity(0.2)),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                  borderSide:
                      const BorderSide(color: Color(0xFF9333EA), width: 2),
                ),
              ),
            )
          else if (q.questionType == 'multiple_select')
            Column(
              children: [
                ...q.options!.map((option) => _buildCheckboxOption(q.id, option)),
                if (q.allowOther)
                  _buildCheckboxOption(q.id, 'Other'),
                if (q.allowOther && (multiSelectAnswers[q.id]?.contains('Other') ?? false))
                  Padding(
                    padding: const EdgeInsets.only(left: 32, top: 8),
                    child: TextField(
                      onChanged: (text) => _handleOtherText(q.id, text),
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        hintText: 'Please specify...',
                        hintStyle: const TextStyle(color: Colors.white54),
                        filled: true,
                        fillColor: Colors.white.withOpacity(0.05),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                    ),
                  ),
              ],
            )
          else
            Column(
              children: [
                ...q.options!.map((option) => _buildRadioOption(q.id, option)),
                if (q.allowOther)
                  Column(
                    children: [
                      _buildRadioOption(q.id, 'Other'),
                      if (answers[q.id]?.selectedOption == 'Other')
                        Padding(
                          padding: const EdgeInsets.only(left: 32, top: 8),
                          child: TextField(
                            onChanged: (text) => _handleOtherText(q.id, text),
                            style: const TextStyle(color: Colors.white),
                            decoration: InputDecoration(
                              hintText: 'Please specify...',
                              hintStyle: const TextStyle(color: Colors.white54),
                              filled: true,
                              fillColor: Colors.white.withOpacity(0.05),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildCheckboxOption(int questionId, String option) {
    final isSelected = multiSelectAnswers[questionId]?.contains(option) ?? false;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: InkWell(
        onTap: () => _handleMultiSelect(questionId, option, !isSelected),
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: isSelected
                ? const Color(0xFF9333EA).withOpacity(0.1)
                : Colors.white.withOpacity(0.05),
            border: Border.all(
              color: isSelected
                  ? const Color(0xFF9333EA)
                  : Colors.white.withOpacity(0.2),
              width: 2,
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            children: [
              Checkbox(
                value: isSelected,
                onChanged: (value) =>
                    _handleMultiSelect(questionId, option, value ?? false),
                activeColor: const Color(0xFF9333EA),
                checkColor: Colors.white,
                side: BorderSide(
                  color: isSelected
                      ? const Color(0xFF9333EA)
                      : Colors.white.withOpacity(0.5),
                  width: 2,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
              Expanded(
                child: Text(
                  option,
                  style: const TextStyle(fontSize: 16, color: Colors.white),
                ),
              ),
              if (isSelected)
                const Icon(Icons.check_circle, color: Color(0xFF9333EA), size: 20),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildRadioOption(int questionId, String option) {
    final isSelected = answers[questionId]?.selectedOption == option;

    return Padding(
      padding: const EdgeInsets.only(bottom: 8.0),
      child: InkWell(
        onTap: () =>
            _handleAnswer(questionId, option, isOther: option == 'Other'),
        borderRadius: BorderRadius.circular(12),
        child: Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: isSelected
                ? const Color(0xFF9333EA).withOpacity(0.1)
                : Colors.white.withOpacity(0.05),
            border: Border.all(
              color: isSelected
                  ? const Color(0xFF9333EA)
                  : Colors.white.withOpacity(0.2),
              width: 2,
            ),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Row(
            children: [
              Radio<String>(
                value: option,
                groupValue: answers[questionId]?.selectedOption,
                onChanged: (value) => _handleAnswer(questionId, value!,
                    isOther: value == 'Other'),
                activeColor: const Color(0xFF9333EA),
              ),
              Expanded(
                child: Text(
                  option,
                  style: const TextStyle(fontSize: 16, color: Colors.white),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildSignupForm() {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Container(
                constraints: const BoxConstraints(maxWidth: 400),
                padding: const EdgeInsets.all(24),
                decoration: BoxDecoration(
                  color: Colors.white.withAlpha(13),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: Colors.white.withAlpha(26)),
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        gradient: const LinearGradient(
                          colors: [Color(0xFF9333EA), Color(0xFF3B82F6)],
                        ),
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Icon(Icons.psychology,
                          size: 40, color: Colors.white),
                    ),
                    const SizedBox(height: 24),
                    const Text(
                      'Create Your Account',
                      style: TextStyle(
                        fontSize: 28,
                        fontWeight: FontWeight.bold,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Just one more step to meet your digital twin',
                      style: TextStyle(color: Colors.white70, fontSize: 14),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 32),
                    if (signupError.isNotEmpty)
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 16),
                        decoration: BoxDecoration(
                          color: Colors.red.withAlpha(26),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: Colors.red.withAlpha(77)),
                        ),
                        child: Text(signupError,
                            style: const TextStyle(
                                color: Colors.red, fontSize: 14),
                            textAlign: TextAlign.center),
                      ),
                    TextField(
                      controller: _nameController,
                      style: const TextStyle(color: Colors.white),
                      decoration: InputDecoration(
                        labelText: 'Full Name',
                        labelStyle: const TextStyle(color: Colors.white70),
                        hintText: 'Enter your name',
                        hintStyle: const TextStyle(color: Colors.white54),
                        prefixIcon:
                            const Icon(Icons.person, color: Colors.white70),
                        filled: true,
                        fillColor: Colors.white.withAlpha(13),
                        border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFF9333EA), width: 2)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _emailController,
                      style: const TextStyle(color: Colors.white),
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: 'Email',
                        labelStyle: const TextStyle(color: Colors.white70),
                        hintText: 'Enter your email',
                        hintStyle: const TextStyle(color: Colors.white54),
                        prefixIcon:
                            const Icon(Icons.email, color: Colors.white70),
                        filled: true,
                        fillColor: Colors.white.withAlpha(13),
                        border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFF9333EA), width: 2)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    TextField(
                      controller: _passwordController,
                      style: const TextStyle(color: Colors.white),
                      obscureText: true,
                      decoration: InputDecoration(
                        labelText: 'Password',
                        labelStyle: const TextStyle(color: Colors.white70),
                        hintText: 'Min 6 characters',
                        hintStyle: const TextStyle(color: Colors.white54),
                        prefixIcon:
                            const Icon(Icons.lock, color: Colors.white70),
                        filled: true,
                        fillColor: Colors.white.withAlpha(13),
                        border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide:
                                BorderSide(color: Colors.white.withAlpha(51))),
                        focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                                color: Color(0xFF9333EA), width: 2)),
                      ),
                    ),
                    const SizedBox(height: 24),
                    SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: isLoading ? null : _handleSubmit,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF9333EA),
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12)),
                        ),
                        child: isLoading
                            ? const SizedBox(
                                width: 24,
                                height: 24,
                                child: CircularProgressIndicator(
                                    strokeWidth: 2, color: Colors.white))
                            : const Text('Create My Twin',
                                style: TextStyle(
                                    fontSize: 16, fontWeight: FontWeight.w600)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    TextButton(
                      onPressed: isLoading
                          ? null
                          : () {
                              setState(() {
                                showSignup = false;
                              });
                            },
                      child: const Text('← Back to questions',
                          style: TextStyle(color: Colors.white70)),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildTwinRevealScreen() {
    final twinName =
        (_generatedResult?['twinName'] ?? 'Your Digital Twin').toString();
    final twinSummary = (_generatedResult?['twinSummary'] ??
            'Your 35-trait psychometric baseline is calibrated and ready for honest daily reflection.')
        .toString();
    final personalityObj = _generatedResult?['personality'];
    final pj = personalityObj is Map ? personalityObj['personality_json'] : null;
    final rawArchetype = pj is Map
        ? (pj['archetype'] ?? pj['archetype_title'] ?? '').toString()
        : '';

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          Navigator.pushNamedAndRemoveUntil(context, '/home', (route) => false);
        }
      },
      child: Scaffold(
        body: Container(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFF1A0B2E), Color(0xFF0F0F1E)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Container(
                    padding: const EdgeInsets.all(24),
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha(15),
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(
                        color: const Color(0xFF9333EA).withAlpha(110),
                      ),
                    ),
                    child: Column(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 12, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEC4899).withAlpha(40),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: const Color(0xFFEC4899).withAlpha(100),
                            ),
                          ),
                          child: Text(
                            rawArchetype.isNotEmpty
                                ? rawArchetype.toUpperCase()
                                : 'YOUR DIGITAL TWIN IS AWAKE',
                            style: const TextStyle(
                              color: Color(0xFFF472B6),
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              letterSpacing: 1,
                            ),
                            textAlign: TextAlign.center,
                          ),
                        ),
                        const SizedBox(height: 16),
                        Text(
                          'Meet $twinName',
                          style: const TextStyle(
                            fontSize: 28,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          twinSummary,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 15,
                            height: 1.5,
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  ElevatedButton(
                    onPressed: () {
                      Navigator.pushNamedAndRemoveUntil(
                        context,
                        '/home',
                        (route) => false,
                      );
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF9333EA),
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(vertical: 16),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                    child: const Text(
                      'Start Talking to Your Twin',
                      style:
                          TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                    ),
                  ),
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: () {
                      final refPart = _referralCode.isNotEmpty
                          ? '?ref=${Uri.encodeComponent(_referralCode)}&challenge=twin_match&utm_source=reveal_share'
                          : '?challenge=twin_match&utm_source=reveal_share';
                      final url = 'https://www.twingenie.app/test$refPart';
                      Share.share(
                        'I just calibrated my AI Digital Twin ($twinName) on TwinGenie. Take the 30-sec Blindspot Mirror Test and let\'s compare our minds via Twin Match:\n$url',
                      );
                    },
                    icon: const Icon(Icons.people_outline, color: Colors.white),
                    label: const Text(
                      'Challenge a Friend (Twin Match)',
                      style: TextStyle(color: Colors.white),
                    ),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 15),
                      side: BorderSide(color: Colors.white.withAlpha(65)),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    ),
    );
  }
}

// Models
class Question {
  final int id;
  final String questionText;
  final String questionType;
  final List<String>? options;
  final int screenNumber;
  final bool allowOther;

  Question({
    required this.id,
    required this.questionText,
    required this.questionType,
    this.options,
    required this.screenNumber,
    required this.allowOther,
  });

  factory Question.fromJson(Map<String, dynamic> json) {
    return Question(
      id: json['id'],
      questionText: json['question_text'],
      questionType: json['question_type'] ?? 'single_choice',
      options: json['options_json'] != null
          ? List<String>.from(json['options_json'])
          : null,
      screenNumber: json['screen_number'] ?? 1,
      allowOther: json['allow_other'] ?? true,
    );
  }
}

class QuestionAnswer {
  final int questionId;
  final String? selectedOption;
  final String? answerText;

  QuestionAnswer({
    required this.questionId,
    this.selectedOption,
    this.answerText,
  });

  Map<String, dynamic> toJson() {
    return {
      'question_id': questionId,
      if (selectedOption != null) 'selected_option': selectedOption,
      if (answerText != null) 'answer_text': answerText,
    };
  }
}
