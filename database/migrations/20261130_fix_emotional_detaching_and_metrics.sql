-- =============================================================================
-- Prevent brand-new users from immediately dropping into 'detaching' on turn 1
-- when engagement_frequency starts below 10.
-- Matches emotionalStateEngine.js determineEmotionalState().
-- =============================================================================

CREATE OR REPLACE FUNCTION public.update_emotional_metrics(
    p_user_id UUID,
    p_metric_changes JSONB DEFAULT '{}'::jsonb
)
RETURNS public.emotional_metrics
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_row public.emotional_metrics%ROWTYPE;
    v_weighted NUMERIC(6,2);
    v_prev_state TEXT;
    v_state TEXT;
BEGIN
    INSERT INTO public.emotional_metrics (user_id)
    VALUES (p_user_id)
    ON CONFLICT (user_id) DO NOTHING;

    UPDATE public.emotional_metrics
    SET
        trust_level = GREATEST(0, LEAST(100, COALESCE(trust_level, 0) + COALESCE((p_metric_changes->>'trust_level')::INT, 0))),
        openness_level = GREATEST(0, LEAST(100, COALESCE(openness_level, 0) + COALESCE((p_metric_changes->>'openness_level')::INT, 0))),
        dependency_score = GREATEST(0, LEAST(100, COALESCE(dependency_score, 0) + COALESCE((p_metric_changes->>'dependency_score')::INT, 0))),
        vulnerability_level = GREATEST(0, LEAST(100, COALESCE(vulnerability_level, 0) + COALESCE((p_metric_changes->>'vulnerability_level')::INT, 0))),
        engagement_frequency = GREATEST(0, LEAST(100, COALESCE(engagement_frequency, 0) + COALESCE((p_metric_changes->>'engagement_frequency')::INT, 0))),
        goal_progress = GREATEST(0, LEAST(100, COALESCE(goal_progress, 0) + COALESCE((p_metric_changes->>'goal_progress')::INT, 0))),
        emotional_valence = GREATEST(0, LEAST(100, COALESCE(emotional_valence, 50) + COALESCE((p_metric_changes->>'emotional_valence')::INT, 0))),
        relationship_depth = GREATEST(0, LEAST(100, COALESCE(relationship_depth, 0) + COALESCE((p_metric_changes->>'relationship_depth')::INT, 0))),
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING * INTO v_row;

    v_weighted := ROUND((
        COALESCE(v_row.trust_level, 0) * 0.20 +
        COALESCE(v_row.openness_level, 0) * 0.15 +
        COALESCE(v_row.dependency_score, 0) * 0.25 +
        COALESCE(v_row.vulnerability_level, 0) * 0.15 +
        COALESCE(v_row.engagement_frequency, 0) * 0.10 +
        COALESCE(v_row.goal_progress, 0) * 0.10 +
        COALESCE(v_row.emotional_valence, 50) * 0.05
    )::numeric, 2);

    v_prev_state := COALESCE(v_row.emotional_state, 'new_user');

    -- Only users who moved past 'new_user' can transition to 'detaching' when engagement < 10
    IF v_prev_state IN ('bonding', 'attached', 'emotionally_dependent')
       AND COALESCE(v_row.engagement_frequency, 0) < 10 THEN
        v_state := 'detaching';
    ELSIF v_prev_state = 'detaching' THEN
        IF COALESCE(v_row.trust_level, 0) >= 15 AND COALESCE(v_row.engagement_frequency, 0) >= 20 THEN
            v_state := 'bonding';
        ELSE
            v_state := 'detaching';
        END IF;
    ELSIF v_prev_state = 'attached' AND COALESCE(v_row.vulnerability_level, 0) >= 50 THEN
        v_state := 'emotionally_dependent';
    ELSIF v_prev_state = 'emotionally_dependent' THEN
        IF COALESCE(v_row.vulnerability_level, 0) < 25 THEN
            v_state := 'attached';
        ELSE
            v_state := 'emotionally_dependent';
        END IF;
    ELSIF v_prev_state = 'bonding' AND COALESCE(v_row.dependency_score, 0) >= 40 THEN
        v_state := 'attached';
    ELSIF v_prev_state = 'attached' THEN
        IF COALESCE(v_row.dependency_score, 0) < 20 THEN
            v_state := 'bonding';
        ELSE
            v_state := 'attached';
        END IF;
    ELSIF v_prev_state = 'new_user' AND COALESCE(v_row.trust_level, 0) >= 20 THEN
        v_state := 'bonding';
    ELSIF v_prev_state = 'bonding' THEN
        IF COALESCE(v_row.trust_level, 0) < 5 THEN
            v_state := 'new_user';
        ELSE
            v_state := 'bonding';
        END IF;
    ELSE
        v_state := 'new_user';
    END IF;

    UPDATE public.emotional_metrics
    SET weighted_score = v_weighted,
        emotional_state = v_state,
        updated_at = NOW()
    WHERE user_id = p_user_id
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;
