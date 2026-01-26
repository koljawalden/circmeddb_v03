import React, { useEffect, useRef } from "react";

const SliderButtonGroup = ({ options, activeValue, onChange }) => {
    const containerRef = useRef(null);
    const buttonRefs = useRef([]);

    const updateSliderPosition = () => {
        const index = options.findIndex(option => option.value === activeValue);

        if (buttonRefs.current[index]) {
            const button = buttonRefs.current[index];
            const container = containerRef.current;
            const offsetLeft = button.offsetLeft;
            const width = button.offsetWidth;

            container.style.setProperty('--slider-left', `${offsetLeft}px`);
            container.style.setProperty('--slider-width', `${width}px`);
        }
    };

    useEffect(() => {
        updateSliderPosition();
        window.addEventListener('resize', updateSliderPosition);

        return () => {
            window.removeEventListener('resize', updateSliderPosition);
        };
    }, [activeValue, options]);

    return (
        <div className="shift-wrapper" ref={containerRef}>
            <div className="shift-slider has-shadow" />
            {options.map((option, index) => (
                <React.Fragment key={option.value}>
                    <button
                        ref={(el) => buttonRefs.current[index] = el}
                        onClick={() => onChange(option.value)}
                        className={`shift-button ${activeValue === option.value ? "active" : ""}`}
                    >
                        {option.label}
                    </button>
                    {/* Trennlinie außer nach dem letzten Button */}
                    {index < options.length - 1 && (
                        <div 
                            className={`vertical-divider ${
                                (activeValue === option.value || activeValue === options[index + 1]?.value) 
                                    ? "is-hidden" 
                                    : ""
                            }`}
                        />
                    )}
                </React.Fragment>
            ))}
        </div>
    );
};

export default SliderButtonGroup;