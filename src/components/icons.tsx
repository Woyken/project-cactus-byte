import type { JSX } from "@solidjs/web";

type IconProps = {
	size?: number;
	class?: string;
};

function SvgIcon(props: IconProps & { children: JSX.Element }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width={props.size ?? 24}
			height={props.size ?? 24}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			class={props.class}
			aria-hidden="true"
		>
			{props.children}
		</svg>
	);
}

export function Clock(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<circle cx="12" cy="12" r="10" />
			<polyline points="12 6 12 12 16 14" />
		</SvgIcon>
	);
}

export function Globe(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<circle cx="12" cy="12" r="10" />
			<path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
			<path d="M2 12h20" />
		</SvgIcon>
	);
}

export function Home(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
			<polyline points="9 22 9 12 15 12 15 22" />
		</SvgIcon>
	);
}

export function MapPin(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
			<circle cx="12" cy="10" r="3" />
		</SvgIcon>
	);
}

export function Menu(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<line x1="4" x2="20" y1="6" y2="6" />
			<line x1="4" x2="20" y1="12" y2="12" />
			<line x1="4" x2="20" y1="18" y2="18" />
		</SvgIcon>
	);
}

export function MessageCircle(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
		</SvgIcon>
	);
}

export function Users(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
			<circle cx="9" cy="7" r="4" />
			<path d="M22 21v-2a4 4 0 0 0-3-3.87" />
			<path d="M16 3.13a4 4 0 0 1 0 7.75" />
		</SvgIcon>
	);
}

export function X(props: IconProps) {
	return (
		<SvgIcon size={props.size} class={props.class}>
			<line x1="18" x2="6" y1="6" y2="18" />
			<line x1="6" x2="18" y1="6" y2="18" />
		</SvgIcon>
	);
}
